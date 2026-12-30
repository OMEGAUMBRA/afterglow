import { getLocalModelCapabilities } from './local-model.js?v=141';
import {
  STORY_CARD_STYLES,
  renderStoryCardCanvas,
  canvasToPngBlob,
  downloadBlob,
  shareOrDownloadStoryCard,
} from './story-card.js?v=260';
import { runLocalReadings } from './local-reading-runner.js?v=184';
import { addIllustrativeStoryReading } from './story-example-reading.js?v=183';
import { SCENE_VERSION, describeDailyScene, describePersonScene } from './daily-scenes.js?v=183';
import { buildDailySceneReading } from './reader.js?v=284';
import { recoverInstagramNames, isInstagramPlaceholder } from './instagram-names.js?v=154';
import { buildConversationChapters, CHAPTERS_VERSION } from './conversation-chapters.js';
import {
  parseUploadedFiles,
  parseFromUrl,
  parseWhatsAppText,
  parseWhatsAppStream,
  zipEntryToStream,
  validateUploadFile,
  sniffFileKind,
  detectParticipants,
  runWorkerBuild,
  runWorkerParseStream,
  createSampleArchive,
  createLazyMediaIndex,
} from './parser.js?v=285';
import { buildArchivePsychology, buildChatQuiz, buildVerdict, detectChatMode, FAMILY_STRONG_NAME_RE, VERDICT_VERSION } from './psych-engine.js?v=276';
import {
  generateAfterglowAI,
  generateUnifiedInsightsAI,
  generateEditorialReportAI,
  generateVerdictAI,
  generateFreshQuizAI,
  generateFramedLinesAI,
  pickFramedLinesLocal,
  isJunkFramedQuote,
  QUIZ_ROUND_DECKS,
  inferMissingNamesWithAI,
  buildClipboardPacket,
  applyAiDayReadings,
  extractJson,
  describeProvider,
  validateWorkerUrl,
  runPrompt,
} from './ai-engine.js?v=284';
import { askOracle } from './oracle.js?v=284';
import { saveArchive, saveArchiveSkeleton, loadArchive, clearArchive, exportPortableHtml } from './storage.js?v=285';
import { initOneko } from './oneko.js?v=284';
import { bindMicroInteractions, liquidHeartHtml } from './micro-interactions.js?v=284';
import { buildEditorialChapters, odometerHtml } from './editorial-chapters.js?v=183';
import { openWhatsAppTutorial } from './export-tutorial.js?v=284';
import { renderWalkthroughOverlay, enhanceWalkthroughOverlay, triggerWalkthroughBurst } from './story-walkthrough.js?v=285';
import { buildContextModalController, findAnchorMessageIndex, sliceContextWindow } from './context-viewer.js?v=169';
import { buildDeepReport } from './deep-patterns.js?v=284';
import {
  buildMirrorEvidencePacket,
  buildLocalMirrorReport,
  buildMirrorAiPrompt,
  generateMirrorReportAI,
  parsePastedMirrorReport,
  verifyMirrorReportQuotes,
} from './mirror-report.js?v=284';

/* ---------- DOM Handles ---------- */
const shellEl = document.getElementById('shell');
const appEl = document.getElementById('app');
const dockNav = document.getElementById('dock-nav');
const mobileDock = document.getElementById('mobile-dock');
const archiveStatusBar = document.getElementById('archive-status-bar');
const btnExport = document.getElementById('btn-export');
const btnNew = document.getElementById('btn-new');
const selPet = document.getElementById('sel-pet');
const brandHome = document.getElementById('brand-home');
const dockSplash = document.getElementById('dock-splash');

const btnThemeDrawer = document.getElementById('btn-theme-drawer');
const btnCloseThemes = document.getElementById('btn-close-themes');
const themePopover = document.getElementById('theme-popover');
const tpBaseGrid = document.getElementById('tp-base-grid');
const tpVerdictGrid = document.getElementById('tp-verdict-grid');
const currentThemeDot = document.getElementById('current-theme-dot');
const currentThemeName = document.getElementById('current-theme-name');

const ambientStickersEl = document.getElementById('ambient-stickers');
const lightbox = document.getElementById('lightbox');
const lbClose = document.getElementById('lb-close');
const privacyModal = document.getElementById('privacy-modal');
const pvClose = document.getElementById('pv-close');

function privacyStripHtml(extraAttrs = '') {
  return `<div class="privacy-strip"${extraAttrs}>
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>
    <span>No sign-up · Raw file stays on your device · Never stored or sold</span>
    <button type="button" class="privacy-learn-btn" data-open-privacy="1">Privacy details</button>
  </div>`;
}

function renderPrivacyTrustBanner() {
  return `
    <section class="ag-priv-slip" aria-label="Privacy note">
      <div class="ag-ps-left">
        <p class="ag-ps-title">Your chat file never lands on our servers.</p>
        <p class="ag-ps-copy">No account, no database, no ads, and nothing saved on our side. Hold <strong>New chat</strong> anytime to wipe everything from this browser.</p>
        <div class="ag-ps-meta">
          <span>No login or email</span>
          <i aria-hidden="true">·</i>
          <span>Zero tracking</span>
          <i class="ag-ps-sep-hide" aria-hidden="true">·</i>
          <button type="button" class="ag-ps-link" data-open-privacy="1">Read full privacy notes →</button>
        </div>
      </div>
      <div class="ag-ps-diagram" aria-hidden="true">
        <div class="ag-ps-node">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="3" width="12" height="18" rx="2.5"/><line x1="10.5" y1="17.5" x2="13.5" y2="17.5"/></svg>
          <span>Your file</span>
        </div>
        <div class="ag-ps-linkline is-open">
          <span class="ag-ps-dot"></span>
        </div>
        <div class="ag-ps-node is-here">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 9h18"/><circle cx="6.5" cy="6.5" r="0.8" fill="currentColor"/><circle cx="9.5" cy="6.5" r="0.8" fill="currentColor"/></svg>
          <span>Your browser</span>
        </div>
        <div class="ag-ps-linkline is-blocked">
          <span class="ag-ps-x">×</span>
        </div>
        <div class="ag-ps-node is-empty">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="6" rx="7" ry="2.5"/><path d="M5 6v6c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V6"/><path d="M5 12v6c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-6"/></svg>
          <span>Our servers</span>
        </div>
      </div>
    </section>
  `;
}

/* ---------- Theme Catalog (3 Approved Themes: Anime, Bubblegum, Café) ---------- */
const BASE_THEME_CATALOG = [
  { id: 'anime',     name: 'Anime',     desc: 'Sakura notebook & petals',   dot: '#ec4899', swatches: ['#fef6fb', '#ec4899', '#3b82f6'], meta: '#fef6fb' },
  { id: 'bubblegum', name: 'Bubblegum', desc: 'Calm paper, orange pop & live bubbles', dot: '#ff6b2b', swatches: ['#f6f6fa', '#ff5ca8', '#ff6b2b'], meta: '#f5f5f9' },
  { id: 'cafe',      name: 'Cozy Café', desc: 'Espresso, latte & sage',     dot: '#e07a5f', swatches: ['#1b1411', '#e07a5f', '#f2cc8f'], meta: '#1b1411' },
];

const VERDICT_THEME_CATALOG = [];
const ALL_THEMES = [...BASE_THEME_CATALOG];
const BASE_THEME_IDS = BASE_THEME_CATALOG.map((t) => t.id);
const THEME_MAP = Object.fromEntries(ALL_THEMES.map((t) => [t.id, t]));

const THEME_SIDE_STICKERS = {
  anime: [
    '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"><path d="M24 24c0-9 5-16 0-20-5 4 0 11 0 20Z"/><path d="M24 24c8.5-2.8 16.5-.2 19-6.2-5.4-3.4-10.5 3.4-19 6.2Z"/><path d="M24 24c5.2 7.3 5.2 15.6 11.4 16.4 1.6-6.2-6.2-9.1-11.4-16.4Z"/><path d="M24 24c-5.2 7.3-13.2 9.9-11.4 16.4 6.2-.8 6.2-9.1 11.4-16.4Z"/><path d="M24 24c-8.5-2.8-13.6-9.6-19-6.2 2.5 6 10.5 3.4 19 6.2Z"/><circle cx="24" cy="24" r="1.8" fill="currentColor" stroke="none"/></svg>',
    '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"><path d="M24 5c.9 10.2 8.8 18.1 19 19-10.2.9-18.1 8.8-19 19-.9-10.2-8.8-18.1-19-19 10.2-.9 18.1-8.8 19-19Z"/></svg>',
    '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linecap="round"><circle cx="24" cy="24" r="15" stroke-dasharray="2 5"/><circle cx="24" cy="24" r="6.5"/></svg>',
    '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"><path d="M12 38C14 23 23 14 38 10c-2 15-11 24-26 28Z"/><path d="M12 38c9-9 17-17 26-28"/></svg>',
    '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"><path d="M31 9a16 16 0 1 0 8 28.8A13 13 0 1 1 31 9Z"/></svg>',
    '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"><path d="M24 8v32M8 24h32"/><circle cx="24" cy="24" r="4.5"/></svg>',
  ],
  bubblegum: [
    '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linecap="round"><circle cx="24" cy="24" r="16"/><circle cx="24" cy="24" r="9.5" stroke-dasharray="2 4"/></svg>',
    '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"><path d="M24 6c.8 9.6 8.4 17.2 18 18-9.6.8-17.2 8.4-18 18-.8-9.6-8.4-17.2-18-18 9.6-.8 17.2-8.4 18-18Z"/></svg>',
    '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linecap="round"><path d="M10 30c8-12 20-12 28 0"/><path d="M10 20c8 12 20 12 28 0"/></svg>',
    '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="24 7 40 24 24 41 8 24 24 7"/><circle cx="24" cy="24" r="2.2" fill="currentColor" stroke="none"/></svg>',
    '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linecap="round"><ellipse cx="24" cy="24" rx="18" ry="8" transform="rotate(-24 24 24)"/><circle cx="24" cy="24" r="2.5"/></svg>',
    '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"><path d="M14 14l20 20M34 14L14 34"/><circle cx="24" cy="24" r="3" fill="var(--bg)"/></svg>',
  ],
  cafe: [
    '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linecap="round"><path d="M31 9a16 16 0 1 0 8 28.8A13 13 0 1 1 31 9Z"/></svg>',
    '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linecap="round"><path d="M24 5c.9 10.2 8.8 18.1 19 19-10.2.9-18.1 8.8-19 19-.9-10.2-8.8-18.1-19-19 10.2-.9 18.1-8.8 19-19Z"/></svg>',
    '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round"><circle cx="24" cy="24" r="16" stroke-dasharray="1.5 5.5"/><circle cx="24" cy="24" r="4"/></svg>',
    '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round"><path d="M12 37C15 21 24 13 37 11c-2 13-10 22-25 26Z"/><path d="M12 37c8-9 16-17 25-26"/></svg>',
    '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round"><ellipse cx="24" cy="24" rx="18" ry="7.5" transform="rotate(28 24 24)"/></svg>',
    '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linecap="round"><path d="M24 8v32M8 24h32"/><path d="M16 16l16 16M32 16L16 32" opacity="0.5"/></svg>',
  ],
};

const SPLASH_FACTS = [
  { code: 'REAL-QUOTES', text: 'Every quote pulled word-for-word' },
  { code: 'ON-DEVICE',   text: 'Raw file stays on device · No sign-up' },
  { code: '4-PLATFORMS', text: 'WhatsApp · IG · Snap · Telegram' },
  { code: 'COMPANION',   text: 'Enable pixel pet anytime' },
  { code: 'FULL-ARC',    text: 'First text to the latest message' },
  { code: 'THEMES',      text: 'Sakura, Bubblegum & Midnight Velvet' },
];

const EXPORT_GUIDES = {
  whatsapp: {
    name: 'WhatsApp',
    fmt: 'TXT or ZIP export',
    color: '#25D366',
    bg: '#25D366',
    helpUrl: 'https://faq.whatsapp.com/1180414079177245/',
    helpLabel: 'Official WhatsApp guide ↗',
    output: 'WhatsApp Chat with [Name].zip  or  .txt',
    logo: `<svg viewBox="0 0 24 24" fill="#ffffff" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z"/></svg>`,
    note: 'Android exports a raw .txt file; iOS exports a .zip containing _chat.txt. Afterglow reads both instantly.',
    steps: [
      { img: 'assets/guides/wa-step-1.webp?v=106', title: 'Open menu → Tap More', desc: 'Open the chat, tap ⋮ in the top-right corner, and tap More ▸. (On iPhone, tap the contact name at the top.)' },
      { img: 'assets/guides/wa-step-2.webp?v=106', title: 'Tap Export chat', desc: 'Inside the More menu, select Export chat. (On iPhone, scroll down the Contact Info screen to Export Chat.)' },
      { img: 'assets/guides/wa-step-3.webp?v=106', title: 'Choose Without media', desc: 'Tap Without media so the file stays tiny and Afterglow reads years of messages in seconds.' },
      { img: 'assets/guides/wa-step-4.webp?v=106', title: 'Save and drop it above', desc: 'Save the .txt or .zip file to your phone or laptop, then drop it into the box at the top.' },
    ],
  },
  instagram: {
    name: 'Instagram',
    fmt: 'JSON ZIP archive',
    color: '#E1306C',
    bg: 'radial-gradient(circle at 30% 107%, #fdf497 0%, #fdf497 5%, #fd5949 45%, #d6249f 60%, #285AEB 90%)',
    helpUrl: 'https://accountscenter.meta.com/info_and_permissions/dyi/',
    helpLabel: 'Open Accounts Center ↗',
    output: 'messages/inbox/[chat]/message_1.json',
    logo: `<svg viewBox="0 0 24 24" fill="#ffffff" aria-hidden="true"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z"/></svg>`,
    note: 'Meta emails a download link inside 4 days. Drop the entire .zip and use our built-in chat picker.',
    steps: [
      { img: 'assets/guides/ig-step-1.webp?v=102', title: 'Open Accounts Center', desc: 'Profile → ☰ → Settings and activity, then tap Accounts Center.' },
      { img: 'assets/guides/ig-step-2.webp?v=102', title: 'Your information & permissions', desc: 'Inside Accounts Centre, tap Your information and permissions.' },
      { img: 'assets/guides/ig-step-3.webp?v=102', title: 'Export your information', desc: 'Tap Export your information (older versions say Download your information).' },
      { img: 'assets/guides/ig-step-4.webp?v=102', title: 'Tap Create export', desc: 'Choose Create export → your Instagram profile → Export to device.' },
      { img: 'assets/guides/ig-step-5.webp?v=102', title: 'Pick Messages + JSON', desc: 'Select Messages only, set Date range to All time, switch Format to JSON, then upload the emailed .zip.' },
    ],
  },
  snapchat: {
    name: 'Snapchat',
    fmt: 'Saved chats JSON',
    color: '#D4A800',
    bg: '#FFFC00',
    helpUrl: 'https://accounts.snapchat.com/',
    helpLabel: 'Open My Data portal ↗',
    output: 'json/chat_history.json',
    logo: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#FFFFFF" stroke="#000000" stroke-width="1.4" stroke-linejoin="round" d="M12.166 2.5c2.775 0 4.65 1.946 4.922 4.783.095.984-.014 1.787-.096 2.478.268.187.742.28 1.242.192.416-.074.82.133.902.477.08.342-.16.72-.572.885-.474.19-1.08.348-1.444.66-.195.166-.244.442-.033.763.64 1.003 1.703 2.025 3.047 2.546.37.143.553.473.44.822-.116.36-.534.588-1.064.656-.474.06-.92.226-1.093.642-.137.33-.27.716-.752.785-.557.08-1.158-.09-1.855.1-.66.18-1.26.86-2.126 1.375-.433.257-.972.37-1.482.37s-1.05-.113-1.482-.37c-.866-.515-1.466-1.195-2.126-1.375-.697-.19-1.298-.02-1.855-.1-.482-.07-.615-.455-.752-.785-.173-.416-.62-.582-1.093-.642-.53-.068-.948-.296-1.064-.656-.113-.35.07-.68.44-.822 1.344-.52 2.407-1.543 3.047-2.546.21-.32.162-.597-.033-.763-.364-.312-.97-.47-1.444-.66-.412-.165-.653-.543-.572-.885.08-.344.486-.55.902-.477.5.088.974-.005 1.242-.192-.082-.69-.191-1.494-.096-2.478C7.516 4.446 9.391 2.5 12.166 2.5z"/></svg>`,
    note: 'Snapchat only includes saved chats in My Data exports — expired/unsaved messages are not stored by Snapchat.',
    steps: [
      { img: 'assets/guides/snap-step-1.webp?v=106', title: 'Open My Data settings', desc: 'In Snapchat go to Profile → Settings ⚙️ → My Data, or sign in at accounts.snapchat.com.' },
      { img: 'assets/guides/snap-step-2.webp?v=106', title: 'Toggle Chat History + JSON', desc: 'Check Chat History and turn on Export JSON files so raw message data is included, then submit.' },
      { img: 'assets/guides/snap-step-3.webp?v=106', title: 'Drop chat_history.json', desc: 'Download the .zip from your email and drop either the .zip or json/chat_history.json into Afterglow.' },
    ],
  },
  telegram: {
    name: 'Telegram',
    fmt: 'Desktop JSON',
    color: '#26A5E4',
    bg: '#26A5E4',
    helpUrl: 'https://desktop.telegram.org/',
    helpLabel: 'Get Telegram Desktop ↗',
    output: 'ChatExport_YYYY-MM-DD/result.json',
    logo: `<svg viewBox="0 0 24 24" fill="#ffffff" aria-hidden="true"><path d="M19.86 4.35c.74-.3 1.48.35 1.32 1.13l-2.6 12.66c-.19.9-.93 1.25-1.7.83l-3.83-2.82-1.85 1.78c-.21.21-.39.39-.79.39l.27-3.9 7.1-6.41c.31-.27-.07-.43-.48-.16l-8.77 5.52-3.78-1.18c-.82-.26-.84-.82.17-1.22L19.86 4.35z"/></svg>`,
    note: 'Exporting requires the free Telegram Desktop app (not mobile or web). Secret Chats cannot be exported.',
    steps: [
      { img: 'assets/guides/tg-step-1.webp?v=106', title: 'Open in Telegram Desktop', desc: 'Open the target chat in Telegram Desktop, click ⋮ in the top right, and choose Export chat history.' },
      { img: 'assets/guides/tg-step-2.webp?v=106', title: 'Switch to Machine-readable JSON', desc: 'Uncheck large media for speed, switch Format to Machine-readable JSON, and hit Export.' },
      { img: 'assets/guides/tg-step-3.webp?v=106', title: 'Drop result.json above', desc: 'Open the exported ChatExport folder and drop result.json right into Afterglow.' },
    ],
  },
};

function splashMeta(idx = state.splashIdx) {
  return SPLASH_FACTS[((idx % SPLASH_FACTS.length) + SPLASH_FACTS.length) % SPLASH_FACTS.length];
}

function themeStickerIcon(themeId) {
  if (themeId === 'bubblegum') return '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.6 6.4L21 9.2l-4.9 4.5L17.4 20 12 16.5 6.6 20l1.3-6.3L3 9.2l6.4-.8L12 2z"/></svg>';
  if (themeId === 'cafe') return '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 8h1a4 4 0 1 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/><line x1="6" y1="2" x2="6" y2="4"/><line x1="10" y1="2" x2="10" y2="4"/><line x1="14" y1="2" x2="14" y2="4"/></svg>';
  return '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>';
}

function renderAmbientStickers(themeId) {
  if (!ambientStickersEl) return;
  // .ambient-stickers is hidden on phones (<=860px) — never download/decode 8 animated 512px WebPs invisibly!
  if (window.matchMedia?.('(max-width: 860px)').matches) {
    ambientStickersEl.innerHTML = '';
    return;
  }
  const sideSets = {
    anime: [
      { code: '1f344', motion: 'stk-bob' },     // retro red mushroom (Mario vibe!)
      { code: '1f338', motion: 'stk-bob' },     // sakura blossom
      { code: '1f47e', motion: 'stk-bob' },     // pixel arcade invader
      { code: '1f31f', motion: 'stk-flicker' }, // super star
      { code: '1f331', motion: 'stk-bob' },     // sprouting plant
      { code: '1f98a', motion: 'stk-wobble' },  // fox
      { code: '1f98b', motion: 'stk-bob' },     // butterfly
      { code: '1f31d', motion: 'stk-wobble' },  // moon
    ],
    bubblegum: [
      { code: '1f344', motion: 'stk-bob' },     // retro red mushroom
      { code: '1f47e', motion: 'stk-bob' },     // pixel arcade invader
      { code: '1fa77', motion: 'stk-beat' },    // pink heart
      { code: '1f31f', motion: 'stk-flicker' }, // super star
      { code: '1f388', motion: 'stk-bob' },     // balloon
      { code: '1f984', motion: 'stk-bob' },     // unicorn
      { code: '1f9cb', motion: 'stk-wobble' },  // boba
      { code: '1fa90', motion: 'stk-spin-slow' }, // ringed planet
    ],
    cafe: [
      { code: '1f344', motion: 'stk-bob' },     // retro red mushroom
      { code: '2615',  motion: 'stk-wobble' },  // hot coffee
      { code: '1fa90', motion: 'stk-spin-slow' }, // ringed planet
      { code: '1f47e', motion: 'stk-bob' },     // pixel arcade invader
      { code: '1f989', motion: 'stk-bob' },     // night owl
      { code: '1f331', motion: 'stk-bob' },     // sprouting plant
      { code: '1f382', motion: 'stk-wobble' },  // cake (cafe vibe, HTTP 200 verified)
      { code: '2728',  motion: 'stk-flicker' }, // sparkles
    ],
  };
  const list = sideSets[themeId] || sideSets.anime;
  ambientStickersEl.innerHTML = list.map((it, i) => `<span class="amb-stk amb-stk-live as-${i + 1}" aria-hidden="true"><img class="vc-stk-img ${it.motion}" src="${esc(notoAnim(it.code))}" alt="" decoding="async" referrerpolicy="no-referrer" data-hide-on-error="1" /></span>`).join('');
}

function renderFrontPageFunStickers() {
  const isNarrow = window.matchMedia?.('(max-width: 780px)').matches;
  const allPicks = [
    { code: '1f344', motion: 'stk-bob',     cls: 'fp-stk-1' }, // mushroom (power-up vibe!)
    { code: '1f47e', motion: 'stk-bob',     cls: 'fp-stk-2' }, // pixel arcade monster
    { code: '1f31f', motion: 'stk-flicker', cls: 'fp-stk-3' }, // super star
    { code: '1f331', motion: 'stk-bob',     cls: 'fp-stk-4' }, // sprouting plant
    { code: '1f98b', motion: 'stk-bob',     cls: 'fp-stk-5' }, // butterfly
    { code: '1f9cb', motion: 'stk-wobble',  cls: 'fp-stk-7' }, // boba
    { code: '1fa90', motion: 'stk-spin-slow', cls: 'fp-stk-8' }, // ringed planet
  ];
  // Skip the 4 stickers hidden on phones so iOS/Android don't decode hidden 512x512 animated WebPs
  const picks = isNarrow ? allPicks.filter((p) => !['fp-stk-4', 'fp-stk-5', 'fp-stk-6', 'fp-stk-7'].includes(p.cls)) : allPicks;
  return `<div class="ag-front-stickers" aria-hidden="true">${picks.map((p) => `<span class="fp-stk ${p.cls}"><img class="vc-stk-img ${p.motion}" src="${esc(notoAnim(p.code))}" alt="" decoding="async" referrerpolicy="no-referrer" data-hide-on-error="1" /></span>`).join('')}</div>`;
}

function moodIconSvg(vId) {
  if (vId === 'home-base') {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.8 12 3.5l9 7.3"/><path d="M5.5 9.8V19a1.5 1.5 0 0 0 1.5 1.5h10a1.5 1.5 0 0 0 1.5-1.5V9.8"/><path d="M9.5 20.5v-5.2a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v5.2"/></svg>';
  }
  if (vId === 'goodnight-ritual') {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M3 16h18"/><path d="M7 16a5 5 0 0 1 10 0"/><path d="M12 4v2"/><path d="M5.6 9.6l1.4 1.4"/><path d="M18.4 9.6L17 11"/><path d="M16.2 4.3a3.2 3.2 0 0 0 3.5 3.5"/></svg>';
  }
  if (vId === 'night-owls') {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M18 14.5A6.5 6.5 0 1 1 9.5 6a5 5 0 0 0 8.5 8.5Z"/></svg>';
  }
  if (vId === 'should-get-married' || vId === 'soft-launch') {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20s-7-4.4-7-9.8A4.2 4.2 0 0 1 12 7a4.2 4.2 0 0 1 7 3.2C19 15.6 12 20 12 20Z"/></svg>';
  }
  if (vId === 'old-married' || vId === 'married-couple' || vId === 'khana-hotline') {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h12v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V9Z"/><path d="M16 10h2a2.5 2.5 0 0 1 0 5h-2"/><path d="M8 5v1.5M12 4.5V6"/></svg>';
  }
  if (vId === 'exam-warriors' || vId === 'notes-network' || vId === 'solo-vault') {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h11a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2V4Z"/><path d="M9 9h5M9 13h5"/></svg>';
  }
  if (vId === 'build-duo' || vId === 'chaotic-besties') {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2L4.5 13h6.5L10 22l9.5-11H13V2Z"/></svg>';
  }
  if (vId === 'plan-makers') {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="6" r="2.5"/><path d="M8.5 18H13a3 3 0 0 0 0-6h-2a3 3 0 0 1 0-6h4.5"/></svg>';
  }
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3c.7 4.6 4.4 8.3 9 9-4.6.7-8.3 4.4-9 9-.7-4.6-4.4-8.3-9-9 4.6-.7 8.3-4.4 9-9Z"/></svg>';
}

let _spGradSeq = 0;
function surpriseMarkSvg() {
  return `<svg class="surprise-mark" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect class="sp-die" x="3.5" y="3.5" width="17" height="17" rx="4.5" stroke="currentColor" stroke-width="1.8" fill="currentColor" fill-opacity="0.14"/>
    <circle class="sp-pip sp-p1" cx="8.7" cy="8.7" r="1.45" fill="currentColor"/>
    <circle class="sp-pip sp-p2" cx="12" cy="12" r="1.55" fill="currentColor"/>
    <circle class="sp-pip sp-p3" cx="15.3" cy="15.3" r="1.45" fill="currentColor"/>
    <circle class="sp-pip sp-p4" cx="15.3" cy="8.7" r="1.15" fill="currentColor" fill-opacity="0.6"/>
    <circle class="sp-pip sp-p5" cx="8.7" cy="15.3" r="1.15" fill="currentColor" fill-opacity="0.6"/>
  </svg>`;
}

const FLUENT_3D_BASE = 'https://cdn.jsdelivr.net/gh/microsoft/fluentui-emoji@main/assets';
const fluent3d = (folder, file) => `${FLUENT_3D_BASE}/${encodeURIComponent(folder)}/3D/${file}`;
// Real 60fps looping animated WebP emojis — Google Fonts Noto Emoji Animation (CC BY 4.0), all HTTP-200 verified
const NOTO_ANIM_BASE = 'https://fonts.gstatic.com/s/e/notoemoji/latest';
const notoAnim = (code) => `${NOTO_ANIM_BASE}/${code}/512.webp`;

// Motion personality class so every sticker breathes, beats, bobs, flickers, wobbles, or spins
function stickerMotionClass(tag = '') {
  const s = String(tag || '');
  if (/heart|2764|1f493|1f496|1f497|1f49d|1f495|1f494|1f970|1f60d|1f48b|1f48c/i.test(s)) return 'stk-beat';
  if (/1f49e|2728|1f4ab|2604|1f52e|1f32a|sparkle|revolving|crystal|tornado|comet/i.test(s)) return 'stk-spin-slow';
  if (/1f525|26a1|1f31f|2b50|1f31e|1f4a1|1f30b|fire|lightning|star|sun|bulb|volcano/i.test(s)) return 'stk-flicker';
  if (/1f47b|1f31d|1f31a|1f327|2602|1f98b|1f338|1f339|1f490|1f331|ghost|moon|rain|umbrella|butterfly|blossom|rose|bouquet|teddy|seed/i.test(s)) return 'stk-bob';
  if (/1f389|1f38a|1f602|1f62d|1f451|1f3c6|2615|1f35c|1f37f|1f355|1f921|1f643|1f680|party|joy|cry|crown|trophy|coffee|chai|bowl|popcorn|pizza|clown|rocket/i.test(s)) return 'stk-wobble';
  return 'stk-bob';
}

const VERDICT_3D_ICONS = {
  locked:               { url: notoAnim('1f52e'), fallback: fluent3d('Crystal ball', 'crystal_ball_3d.png'), emoji: '🔮', motion: 'stk-spin-slow' },
  'solo-vault':         { url: notoAnim('1f4da'), fallback: fluent3d('Spiral notepad', 'spiral_notepad_3d.png'), emoji: '📓', motion: 'stk-bob' },
  'home-base':          { url: notoAnim('1f331'), fallback: fluent3d('House with garden', 'house_with_garden_3d.png'), emoji: '🏡', motion: 'stk-bob' },
  'khana-hotline':      { url: notoAnim('1f35c'), fallback: fluent3d('Steaming bowl', 'steaming_bowl_3d.png'), emoji: '🍜', motion: 'stk-wobble' },
  'family-advice':      { url: notoAnim('1f970'), fallback: fluent3d('Teddy bear', 'teddy_bear_3d.png'), emoji: '🧸', motion: 'stk-beat' },
  'family-anchor':      { url: notoAnim('1f91d'), fallback: fluent3d('Shield', 'shield_3d.png'), emoji: '🛡️', motion: 'stk-wobble' },
  'exam-warriors':      { url: notoAnim('1f393'), fallback: fluent3d('Graduation cap', 'graduation_cap_3d.png'), emoji: '🎓', motion: 'stk-wobble' },
  'build-duo':          { url: notoAnim('1f680'), fallback: fluent3d('Rocket', 'rocket_3d.png'), emoji: '🚀', motion: 'stk-bob' },
  'notes-network':      { url: notoAnim('1f4a1'), fallback: fluent3d('Light bulb', 'light_bulb_3d.png'), emoji: '💡', motion: 'stk-flicker' },
  'should-get-married': { url: notoAnim('1f48d'), fallback: fluent3d('Ring', 'ring_3d.png'), emoji: '💍', motion: 'stk-flicker' },
  'goodnight-ritual':   { url: notoAnim('1f31e'), fallback: fluent3d('Sun', 'sun_3d.png'), emoji: '☀️', motion: 'stk-spin-slow' },
  'soft-launch':        { url: notoAnim('1f49d'), fallback: fluent3d('Heart with ribbon', 'heart_with_ribbon_3d.png'), emoji: '💝', motion: 'stk-beat' },
  'old-married':        { url: notoAnim('2615'),  fallback: fluent3d('Hot beverage', 'hot_beverage_3d.png'), emoji: '☕', motion: 'stk-wobble' },
  'chaotic-besties':    { url: notoAnim('1f32a_fe0f'), fallback: fluent3d('Tornado', 'tornado_3d.png'), emoji: '🌪️', motion: 'stk-spin-slow' },
  'reel-merchants':     { url: notoAnim('1f37f'), fallback: fluent3d('Popcorn', 'popcorn_3d.png'), emoji: '🍿', motion: 'stk-wobble' },
  'night-owls':         { url: notoAnim('1f31d'), fallback: fluent3d('Crescent moon', 'crescent_moon_3d.png'), emoji: '🌙', motion: 'stk-bob' },
  'senpai-kohai':       { url: notoAnim('1f451'), fallback: fluent3d('Crown', 'crown_3d.png'), emoji: '👑', motion: 'stk-wobble' },
  'plan-makers':        { url: notoAnim('1f4ab'), fallback: fluent3d('World map', 'world_map_3d.png'), emoji: '🗺️', motion: 'stk-spin-slow' },
  'quick-checkin':      { url: notoAnim('1f91d'), fallback: fluent3d('Handshake', 'handshake_3d.png'), emoji: '🤝', motion: 'stk-wobble' },
};

// Live animated Google Noto WebP catalog matched to custom AI verdict titles, vibes & ambient scenes
const VERDICT_SMART_3D = [
  { re: /ghost|vanish|disappear|left on read|ignored|phantom|silent|👻/i, url: notoAnim('1f47b'), fallback: fluent3d('Ghost', 'ghost_3d.png'), emoji: '👻', motion: 'stk-bob' },
  { re: /\b(?:money|cash|expense|expenses|bill|bills|rent|ticket|tickets|upi|paid|pay|payment|transfer|funds|budget|rupee|dollar|kharcha|wallet|bank|owe|owed)\b|[💸💰💵₹$]/i, url: notoAnim('1f4b8'), fallback: fluent3d('Money with wings', 'money_with_wings_3d.png'), emoji: '💸', motion: 'stk-bob' },
  { re: /\b(?:birthday|bday|cake|anniversary)\b|[🎂🧁]/i, url: notoAnim('1f382'), fallback: fluent3d('Birthday cake', 'birthday_cake_3d.png'), emoji: '🎂', motion: 'stk-wobble' },
  { re: /\b(?:heartbreak|broken\s*heart|break[- ]?up|broke\s+up|split\s+up|drifting\s+apart|falling\s+apart|hurt|crash|ended\s+it)\b|[💔]/i, url: notoAnim('1f494'), fallback: fluent3d('Broken heart', 'broken_heart_3d.png'), emoji: '💔', motion: 'stk-beat' },
  { re: /heal|mend|closure|moving on|recover|forgiveness|❤️‍🩹/i, url: notoAnim('2764_fe0f_200d_1fa79'), fallback: fluent3d('Mending heart', 'mending_heart_3d.png'), emoji: '❤️‍🩹', motion: 'stk-beat' },
  { re: /fire|passion|obsession|intense|burn|spicy|electric|❤️‍🔥/i, url: notoAnim('2764_fe0f_200d_1f525'), fallback: fluent3d('Heart on fire', 'heart_on_fire_3d.png'), emoji: '❤️‍🔥', motion: 'stk-beat' },
  { re: /ring|marry|wedding|forever|soulmate|endgame|wifey|husband|💍/i, url: notoAnim('1f48d'), fallback: fluent3d('Ring', 'ring_3d.png'), emoji: '💍', motion: 'stk-flicker' },
  { re: /bouquet|flower|bloom|date|anniversary|💐/i, url: notoAnim('1f490'), fallback: fluent3d('Bouquet', 'bouquet_3d.png'), emoji: '💐', motion: 'stk-bob' },
  { re: /rose|romantic|crush|soft|tender|🌹/i, url: notoAnim('1f339'), fallback: fluent3d('Rose', 'rose_3d.png'), emoji: '🌹', motion: 'stk-bob' },
  { re: /letter|confess|note|poem|dm|💌/i, url: notoAnim('1f48c'), fallback: fluent3d('Love letter', 'love_letter_3d.png'), emoji: '💌', motion: 'stk-beat' },
  { re: /kiss|flirt|tease|lips|💋/i, url: notoAnim('1f48b'), fallback: fluent3d('Kiss mark', 'kiss_mark_3d.png'), emoji: '💋', motion: 'stk-beat' },
  { re: /arrow|cupid|smitten|fall|💘/i, url: notoAnim('1f493'), fallback: fluent3d('Heart with arrow', 'heart_with_arrow_3d.png'), emoji: '💘', motion: 'stk-beat' },
  { re: /revolving|mutual|back and forth|push.?pull|chemistry|💞/i, url: notoAnim('1f49e'), fallback: fluent3d('Revolving hearts', 'revolving_hearts_3d.png'), emoji: '💞', motion: 'stk-spin-slow' },
  { re: /spark|butterfly|butterfl|ador|💖/i, url: notoAnim('1f496'), fallback: fluent3d('Sparkling heart', 'sparkling_heart_3d.png'), emoji: '💖', motion: 'stk-beat' },
  { re: /delulu|clown|fool|self.?own|excuse|liar|cap|lie|🤡/i, url: notoAnim('1f921'), fallback: fluent3d('Clown face', 'clown_face_3d.png'), emoji: '🤡', motion: 'stk-wobble' },
  { re: /tornado|chaos|spiral|whirlwind|mess|unhinged|🌪/i, url: notoAnim('1f32a_fe0f'), fallback: fluent3d('Tornado', 'tornado_3d.png'), emoji: '🌪️', motion: 'stk-spin-slow' },
  { re: /bomb|explos|tea|drama|shock|argument|💣/i, url: notoAnim('1f4a3'), fallback: fluent3d('Bomb', 'bomb_3d.png'), emoji: '💣', motion: 'stk-flicker' },
  { re: /storm|lightning|tension|moody|thunder|fight|🌩/i, url: notoAnim('26a1'), fallback: fluent3d('Cloud with lightning', 'cloud_with_lightning_3d.png'), emoji: '⚡', motion: 'stk-flicker' },
  { re: /volcano|erupt|anger|rage|heated|🌋/i, url: notoAnim('1f30b'), fallback: fluent3d('Volcano', 'volcano_3d.png'), emoji: '🌋', motion: 'stk-flicker' },
  { re: /collision|clash|bang|impact|boom|💥/i, url: notoAnim('1f525'), fallback: fluent3d('Collision', 'collision_3d.png'), emoji: '🔥', motion: 'stk-flicker' },
  { re: /hourglass|slow.?fade|wait|patien|countdown|running out|pending|⏳/i, url: notoAnim('23f3'), fallback: fluent3d('Hourglass not done', 'hourglass_not_done_3d.png'), emoji: '⏳', motion: 'stk-wobble' },
  { re: /clock|late|delay|minute|10\s*min|panic|rush|schedule|alarm|⏰/i, url: notoAnim('23f0'), fallback: fluent3d('Alarm clock', 'alarm_clock_3d.png'), emoji: '⏰', motion: 'stk-wobble' },
  { re: /moon|night|midnight|3\s*am|2\s*am|1\s*am|sleep|insomnia|owl|🌙/i, url: notoAnim('1f31d'), fallback: fluent3d('Crescent moon', 'crescent_moon_3d.png'), emoji: '🌙', motion: 'stk-bob' },
  { re: /comet|streak|fast|wild|space|☄/i, url: notoAnim('2604_fe0f'), fallback: fluent3d('Comet', 'comet_3d.png'), emoji: '☄️', motion: 'stk-spin-slow' },
  { re: /alien|weird|bizarre|random|strange|👽/i, url: notoAnim('1f47d'), fallback: fluent3d('Alien', 'alien_3d.png'), emoji: '👽', motion: 'stk-bob' },
  { re: /skull|dead|roast|crying laughing|oof|💀/i, url: notoAnim('1f480'), fallback: fluent3d('Skull', 'skull_3d.png'), emoji: '💀', motion: 'stk-wobble' },
  { re: /sun|morning|goodnight|sunrise|bright|day|warm|☀/i, url: notoAnim('1f31e'), fallback: fluent3d('Sun', 'sun_3d.png'), emoji: '☀️', motion: 'stk-flicker' },
  { re: /exam|graduat|degree|college|semester|viva|life\s*saver|saver|surviv|🎓/i, url: notoAnim('1f393'), fallback: fluent3d('Graduation cap', 'graduation_cap_3d.png'), emoji: '🎓', motion: 'stk-wobble' },
  { re: /book|study|note|library|read|grind|📚/i, url: notoAnim('1f4da'), fallback: fluent3d('Books', 'books_3d.png'), emoji: '📚', motion: 'stk-bob' },
  { re: /rocket|launch|startup|ship|momentum|grow|hustle|🚀/i, url: notoAnim('1f680'), fallback: fluent3d('Rocket', 'rocket_3d.png'), emoji: '🚀', motion: 'stk-bob' },
  { re: /idea|brain|genius|clever|bulb|smart|💡/i, url: notoAnim('1f4a1'), fallback: fluent3d('Light bulb', 'light_bulb_3d.png'), emoji: '💡', motion: 'stk-flicker' },
  { re: /gem|diamond|rare|precious|value|💎/i, url: notoAnim('1f48e'), fallback: fluent3d('Sparkling heart', 'sparkling_heart_3d.png'), emoji: '💎', motion: 'stk-flicker' },
  { re: /compass|direction|plan|navigate|journey|🧭/i, url: notoAnim('1f4ab'), fallback: fluent3d('World map', 'world_map_3d.png'), emoji: '🗺️', motion: 'stk-spin-slow' },
  { re: /search|detective|receipt|audit|clue|caught|👀|🔍/i, url: notoAnim('1f440'), fallback: fluent3d('Magnifying glass tilted left', 'magnifying_glass_tilted_left_3d.png'), emoji: '👀', motion: 'stk-wobble' },
  { re: /shield|protect|guard|safe|anchor|backup|support|🛡|handshake/i, url: notoAnim('1f91d'), fallback: fluent3d('Shield', 'shield_3d.png'), emoji: '🤝', motion: 'stk-wobble' },
  { re: /food|khana|eat|dinner|noodle|soup|paneer|hostel|hungry|meal|🍜|🍲/i, url: notoAnim('1f35c'), fallback: fluent3d('Steaming bowl', 'steaming_bowl_3d.png'), emoji: '🍜', motion: 'stk-wobble' },
  { re: /chai|coffee|cafe|caffeine|morning cup|☕/i, url: notoAnim('2615'), fallback: fluent3d('Hot beverage', 'hot_beverage_3d.png'), emoji: '☕', motion: 'stk-wobble' },
  { re: /pizza|snack|hangout|slice|🍕/i, url: notoAnim('1f355'), fallback: fluent3d('Pizza', 'pizza_3d.png'), emoji: '🍕', motion: 'stk-wobble' },
  { re: /movie|reel|meme|binge|watch|popcorn|cinema|🍿/i, url: notoAnim('1f37f'), fallback: fluent3d('Popcorn', 'popcorn_3d.png'), emoji: '🍿', motion: 'stk-wobble' },
  { re: /music|song|spotify|playlist|guitar|vibe|🎵|🎶|🎸/i, url: notoAnim('1f3b6'), fallback: fluent3d('Musical notes', 'musical_notes_3d.png'), emoji: '🎶', motion: 'stk-bob' },
  { re: /game|gamer|lobby|squad|clutch|play|dice|risk|chance|bet|luck|🎲|🎮/i, url: notoAnim('1f3b2'), fallback: fluent3d('Game die', 'game_die_3d.png'), emoji: '🎲', motion: 'stk-wobble' },
  { re: /bullseye|target|accurate|spot.?on|💯|🎯/i, url: notoAnim('1f3af'), fallback: fluent3d('Glowing star', 'glowing_star_3d.png'), emoji: '🎯', motion: 'stk-flicker' },
  { re: /crown|king|queen|royalty|legend|iconic|goat|👑/i, url: notoAnim('1f451'), fallback: fluent3d('Crown', 'crown_3d.png'), emoji: '👑', motion: 'stk-wobble' },
  { re: /trophy|winner|champion|mvp|prize|best|🏆/i, url: notoAnim('1f3c6'), fallback: fluent3d('Trophy', 'trophy_3d.png'), emoji: '🏆', motion: 'stk-wobble' },
  { re: /\b(?:party|celebrat\w*|confetti)\b|[🎉🎊]/i, url: notoAnim('1f389'), fallback: fluent3d('Party popper', 'party_popper_3d.png'), emoji: '🎉', motion: 'stk-wobble' },
  { re: /cool|chill|unbother|swag|😎/i, url: notoAnim('1f60e'), fallback: fluent3d('Smiling face with sunglasses', 'smiling_face_with_sunglasses_3d.png'), emoji: '😎', motion: 'stk-wobble' },
  { re: /melt|awkward|overwhelm|cringe|embarrass|🫠/i, url: notoAnim('1fae0'), fallback: fluent3d('Melting face', 'melting_face_3d.png'), emoji: '🫠', motion: 'stk-bob' },
  { re: /salute|respect|loyal|brother|bro|🫡/i, url: notoAnim('1fae1'), fallback: fluent3d('Saluting face', 'saluting_face_3d.png'), emoji: '🫡', motion: 'stk-wobble' },
  { re: /sarcas|irony|fine|upside|🙃/i, url: notoAnim('1f643'), fallback: fluent3d('Upside-down face', 'upside-down_face_3d.png'), emoji: '🙃', motion: 'stk-wobble' },
  { re: /laugh|funny|joke|lol|meme|😂|🤣/i, url: notoAnim('1f602'), fallback: fluent3d('Face with tears of joy', 'face_with_tears_of_joy_3d.png'), emoji: '😂', motion: 'stk-wobble' },
  { re: /cry|tears|miss|sob|😭/i, url: notoAnim('1f62d'), fallback: fluent3d('Broken heart', 'broken_heart_3d.png'), emoji: '😭', motion: 'stk-bob' },
  { re: /mind.?blown|shock|whoa|🤯/i, url: notoAnim('1f92f'), fallback: fluent3d('Sparkles', 'sparkles_3d.png'), emoji: '🤯', motion: 'stk-flicker' },
  { re: /home|family|mummy|mom|dad|papa|sister|wholesome|comfort|care|🧸|🏡/i, url: notoAnim('1f970'), fallback: fluent3d('Teddy bear', 'teddy_bear_3d.png'), emoji: '🥰', motion: 'stk-beat' },
  { re: /umbrella|rain|shelter|cover|stormy|☔|☂/i, url: notoAnim('2602_fe0f'), fallback: fluent3d('Umbrella with rain drops', 'umbrella_with_rain_drops_3d.png'), emoji: '☔', motion: 'stk-bob' },
  { re: /sakura|cherry|blossom|petal|anime|🌸/i, url: notoAnim('1f338'), fallback: fluent3d('Cherry blossom', 'cherry_blossom_3d.png'), emoji: '🌸', motion: 'stk-bob' },
  { re: /tulip|bouquet|petal|garden|bloom|flor|🌷/i, url: notoAnim('1f337'), fallback: fluent3d('Rose', 'rose_3d.png'), emoji: '🌷', motion: 'stk-bob' },
  { re: /lotus|zen|peace|calm|serene|🪷/i, url: notoAnim('1fab7'), fallback: fluent3d('Cherry blossom', 'cherry_blossom_3d.png'), emoji: '🪷', motion: 'stk-bob' },
  { re: /clover|lucky|luck|fortune|🍀/i, url: notoAnim('1f340'), fallback: fluent3d('Seedling', 'seedling_3d.png'), emoji: '🍀', motion: 'stk-wobble' },
  { re: /autumn|fall|maple|october|november|🍁|🍂/i, url: notoAnim('1f341'), fallback: fluent3d('Seedling', 'seedling_3d.png'), emoji: '🍁', motion: 'stk-bob' },
  { re: /leaf|wind|breeze|herb|plant|botanic|green|🍃|🌿/i, url: notoAnim('1f343'), fallback: fluent3d('Seedling', 'seedling_3d.png'), emoji: '🍃', motion: 'stk-bob' },
  { re: /mushroom|forest|fairy|whims|🍄/i, url: notoAnim('1f344'), fallback: fluent3d('Seedling', 'seedling_3d.png'), emoji: '🍄', motion: 'stk-bob' },
  { re: /cactus|desert|prickly|tough|🌵/i, url: notoAnim('1f335'), fallback: fluent3d('Seedling', 'seedling_3d.png'), emoji: '🌵', motion: 'stk-wobble' },
  { re: /tree|pine|mountain|camp|nature|🌲/i, url: notoAnim('1f332'), fallback: fluent3d('Seedling', 'seedling_3d.png'), emoji: '🌲', motion: 'stk-bob' },
  { re: /wave|ocean|sea|beach|surf|coast|tide|🌊/i, url: notoAnim('1f30a'), fallback: fluent3d('Sparkles', 'sparkles_3d.png'), emoji: '🌊', motion: 'stk-bob' },
  { re: /rain|drizzle|monsoon|teardrop|drop|💧|🌧/i, url: notoAnim('1f327_fe0f'), fallback: fluent3d('Umbrella with rain drops', 'umbrella_with_rain_drops_3d.png'), emoji: '🌧️', motion: 'stk-bob' },
  { re: /cloud|daydream|softie|dreamy|☁/i, url: notoAnim('2601_fe0f'), fallback: fluent3d('Sparkles', 'sparkles_3d.png'), emoji: '☁️', motion: 'stk-bob' },
  { re: /planet|saturn|universe|galaxy|cosmic|orbit|🪐/i, url: notoAnim('1fa90'), fallback: fluent3d('Comet', 'comet_3d.png'), emoji: '🪐', motion: 'stk-spin-slow' },
  { re: /ufo|spaceship|out of this world|🛸/i, url: notoAnim('1f6f8'), fallback: fluent3d('Alien', 'alien_3d.png'), emoji: '🛸', motion: 'stk-bob' },
  { re: /firework|sparkler|new year|diwali|boom|🎆/i, url: notoAnim('1f38a'), fallback: fluent3d('Party popper', 'party_popper_3d.png'), emoji: '🎊', motion: 'stk-flicker' },
  { re: /boba|bubble tea|tapioca|🧋/i, url: notoAnim('1f9cb'), fallback: fluent3d('Teacup without handle', 'teacup_without_handle_3d.png'), emoji: '🧋', motion: 'stk-wobble' },
  { re: /tea|matcha|teapot|sip|brew|🍵|🫖/i, url: notoAnim('1fad6'), fallback: fluent3d('Teacup without handle', 'teacup_without_handle_3d.png'), emoji: '🫖', motion: 'stk-wobble' },
  { re: /dango|mochi|cute snack|sweet tooth|🍡/i, url: notoAnim('1f361'), fallback: fluent3d('Sparkles', 'sparkles_3d.png'), emoji: '🍡', motion: 'stk-wobble' },
  { re: /cookie|biscuit|bakery|bake|🍪/i, url: notoAnim('1f36a'), fallback: fluent3d('Hot beverage', 'hot_beverage_3d.png'), emoji: '🍪', motion: 'stk-wobble' },
  { re: /donut|doughnut|sugar|sweet|🍩/i, url: notoAnim('1f369'), fallback: fluent3d('Sparkles', 'sparkles_3d.png'), emoji: '🍩', motion: 'stk-spin-slow' },
  { re: /ice cream|gelato|dessert|sundae|🍦|🍨/i, url: notoAnim('1f368'), fallback: fluent3d('Sparkles', 'sparkles_3d.png'), emoji: '🍨', motion: 'stk-bob' },
  { re: /strawberr|berry|crush|sweetie|🍓/i, url: notoAnim('1f353'), fallback: fluent3d('Red heart', 'red_heart_3d.png'), emoji: '🍓', motion: 'stk-wobble' },
  { re: /cherr|twin|pair|duo|🍒/i, url: notoAnim('1f352'), fallback: fluent3d('Sparkling heart', 'sparkling_heart_3d.png'), emoji: '🍒', motion: 'stk-wobble' },
  { re: /watermelon|summer|fresh|juicy|🍉/i, url: notoAnim('1f349'), fallback: fluent3d('Sparkles', 'sparkles_3d.png'), emoji: '🍉', motion: 'stk-wobble' },
  { re: /avocado|toast|brunch|healthy|🥑/i, url: notoAnim('1f951'), fallback: fluent3d('Seedling', 'seedling_3d.png'), emoji: '🥑', motion: 'stk-bob' },
  { re: /burger|fast food|cheat meal|🍔/i, url: notoAnim('1f354'), fallback: fluent3d('Pizza', 'pizza_3d.png'), emoji: '🍔', motion: 'stk-wobble' },
  { re: /pasta|spaghetti|italian|dinner date|🍝/i, url: notoAnim('1f35d'), fallback: fluent3d('Steaming bowl', 'steaming_bowl_3d.png'), emoji: '🍝', motion: 'stk-wobble' },
  { re: /wine|champagne|toast|cheers|date night|🍷|🍾|🥂/i, url: notoAnim('1f942'), fallback: fluent3d('Party popper', 'party_popper_3d.png'), emoji: '🥂', motion: 'stk-wobble' },
  { re: /cake|bday|birthday|bake|🎂/i, url: notoAnim('1f382'), fallback: fluent3d('Wrapped gift', 'wrapped_gift_3d.png'), emoji: '🎂', motion: 'stk-wobble' },
  { re: /cat|kitty|meow|kitten|purr|neko|🐱/i, url: notoAnim('1f431'), fallback: fluent3d('Cat face', 'cat_face_3d.png'), emoji: '🐱', motion: 'stk-wobble' },
  { re: /fox|clever|sly|kitsune|🦊/i, url: notoAnim('1f98a'), fallback: fluent3d('Sparkles', 'sparkles_3d.png'), emoji: '🦊', motion: 'stk-bob' },
  { re: /owl|night owl|wise|midnight|🦉/i, url: notoAnim('1f989'), fallback: fluent3d('Crescent moon', 'crescent_moon_3d.png'), emoji: '🦉', motion: 'stk-bob' },
  { re: /bear|hug|cuddle|cozy|🐻/i, url: notoAnim('1f43b'), fallback: fluent3d('Teddy bear', 'teddy_bear_3d.png'), emoji: '🐻', motion: 'stk-bob' },
  { re: /panda|sleepy|lazy|chill|🐼/i, url: notoAnim('1f43c'), fallback: fluent3d('Teddy bear', 'teddy_bear_3d.png'), emoji: '🐼', motion: 'stk-wobble' },
  { re: /dolphin|swim|free|playful|🐬/i, url: notoAnim('1f42c'), fallback: fluent3d('Sparkles', 'sparkles_3d.png'), emoji: '🐬', motion: 'stk-bob' },
  { re: /penguin|winter|waddle|loyal|🐧/i, url: notoAnim('1f427'), fallback: fluent3d('Sparkles', 'sparkles_3d.png'), emoji: '🐧', motion: 'stk-wobble' },
  { re: /bee|busy|buzz|honey|sweet|🐝/i, url: notoAnim('1f41d'), fallback: fluent3d('Sparkles', 'sparkles_3d.png'), emoji: '🐝', motion: 'stk-bob' },
  { re: /frog|meme|kermit|pond|🐸/i, url: notoAnim('1f438'), fallback: fluent3d('Sparkles', 'sparkles_3d.png'), emoji: '🐸', motion: 'stk-wobble' },
  { re: /dragon|epic|myth|fierce|🐉/i, url: notoAnim('1f409'), fallback: fluent3d('Fire', 'fire_3d.png'), emoji: '🐉', motion: 'stk-flicker' },
  { re: /unicorn|magical|rare|dream|🦄/i, url: notoAnim('1f984'), fallback: fluent3d('Sparkling heart', 'sparkling_heart_3d.png'), emoji: '🦄', motion: 'stk-bob' },
  { re: /turtle|slow|steady|patient|🐢/i, url: notoAnim('1f422'), fallback: fluent3d('Seedling', 'seedling_3d.png'), emoji: '🐢', motion: 'stk-bob' },
  { re: /snail|slow reply|late repl|🐌/i, url: notoAnim('1f40c'), fallback: fluent3d('Seedling', 'seedling_3d.png'), emoji: '🐌', motion: 'stk-bob' },
  { re: /camera|photo|selfie|pic|snap|flash|📸|📷/i, url: notoAnim('1f4f8'), fallback: fluent3d('Sparkles', 'sparkles_3d.png'), emoji: '📸', motion: 'stk-flicker' },
  { re: /disco|dance|party night|club|mirror ball|🪩/i, url: notoAnim('1faa9'), fallback: fluent3d('Party popper', 'party_popper_3d.png'), emoji: '🪩', motion: 'stk-spin-slow' },
  { re: /sax|jazz|smooth|late night music|🎷/i, url: notoAnim('1f3b7'), fallback: fluent3d('Musical notes', 'musical_notes_3d.png'), emoji: '🎷', motion: 'stk-wobble' },
  { re: /drum|beat|rhythm|loud|🥁/i, url: notoAnim('1f941'), fallback: fluent3d('Musical notes', 'musical_notes_3d.png'), emoji: '🥁', motion: 'stk-wobble' },
  { re: /roller\s*coaster|up and down|highs and lows|emotional|🎢/i, url: notoAnim('1f3a2'), fallback: fluent3d('Tornado', 'tornado_3d.png'), emoji: '🎢', motion: 'stk-wobble' },
  { re: /8.?ball|pool|mystery|magic|🎱/i, url: notoAnim('1f3b1'), fallback: fluent3d('Crystal ball', 'crystal_ball_3d.png'), emoji: '🎱', motion: 'stk-spin-slow' },
  { re: /football|soccer|match|goal|⚽/i, url: notoAnim('26bd'), fallback: fluent3d('Trophy', 'trophy_3d.png'), emoji: '⚽', motion: 'stk-spin-slow' },
  { re: /basketball|hoop|court|ball|🏀/i, url: notoAnim('1f3c0'), fallback: fluent3d('Trophy', 'trophy_3d.png'), emoji: '🏀', motion: 'stk-bob' },
  { re: /arcade|retro|pixel|nerdy|👾/i, url: notoAnim('1f47e'), fallback: fluent3d('Video game', 'video_game_3d.png'), emoji: '👾', motion: 'stk-bob' },
  { re: /robot|tech|code|nerdy|ai|bot|🤖/i, url: notoAnim('1f916'), fallback: fluent3d('Laptop', 'laptop_3d.png'), emoji: '🤖', motion: 'stk-wobble' },
  { re: /car|drive|road|highway|ride|🚗/i, url: notoAnim('1f697'), fallback: fluent3d('World map', 'world_map_3d.png'), emoji: '🚗', motion: 'stk-wobble' },
  { re: /train|station|hostel|commute|travel|🚂/i, url: notoAnim('1f682'), fallback: fluent3d('World map', 'world_map_3d.png'), emoji: '🚂', motion: 'stk-bob' },
  { re: /flight|airport|long.?distance|plane|fly|miles|✈/i, url: notoAnim('2708_fe0f'), fallback: fluent3d('World map', 'world_map_3d.png'), emoji: '✈️', motion: 'stk-bob' },
  { re: /wand|magic|spell|enchant|🪄/i, url: notoAnim('1fa84'), fallback: fluent3d('Sparkles', 'sparkles_3d.png'), emoji: '🪄', motion: 'stk-flicker' },
  { re: /balloon|light|float|celebrat|🎈/i, url: notoAnim('1f388'), fallback: fluent3d('Party popper', 'party_popper_3d.png'), emoji: '🎈', motion: 'stk-bob' },
  { re: /bell|notif|ping|ring|ding|🔔/i, url: notoAnim('1f514'), fallback: fluent3d('Alarm clock', 'alarm_clock_3d.png'), emoji: '🔔', motion: 'stk-wobble' },
  { re: /star.?struck|amazed|wow|obsess|idol|🤩/i, url: notoAnim('1f929'), fallback: fluent3d('Glowing star', 'glowing_star_3d.png'), emoji: '🤩', motion: 'stk-flicker' },
  { re: /shush|secret|quiet|hush|whisper|🤫/i, url: notoAnim('1f92b'), fallback: fluent3d('Locked', 'locked_3d.png'), emoji: '🤫', motion: 'stk-wobble' },
  { re: /peek|shy|blush|lurk|stalk|🫣/i, url: notoAnim('1fae3'), fallback: fluent3d('Sparkles', 'sparkles_3d.png'), emoji: '🫣', motion: 'stk-wobble' },
  { re: /monkeys?|no evil|oops|embarrass|🙈/i, url: notoAnim('1f648'), fallback: fluent3d('Sparkles', 'sparkles_3d.png'), emoji: '🙈', motion: 'stk-wobble' },
  { re: /prayer|bless|manifest|hope|please|🙏/i, url: notoAnim('1f64f'), fallback: fluent3d('Sparkles', 'sparkles_3d.png'), emoji: '🙏', motion: 'stk-bob' },
  { re: /medal|gold|champion|first|🥇/i, url: notoAnim('1f947'), fallback: fluent3d('Trophy', 'trophy_3d.png'), emoji: '🥇', motion: 'stk-wobble' },
  { re: /bicep|strong|gym|grind|power|💪/i, url: notoAnim('1f4aa'), fallback: fluent3d('High voltage', 'high_voltage_3d.png'), emoji: '💪', motion: 'stk-wobble' },
  { re: /halo|angel|innocent|saint|😇/i, url: notoAnim('1f607'), fallback: fluent3d('Sparkles', 'sparkles_3d.png'), emoji: '😇', motion: 'stk-bob' },
  { re: /devil|trouble|chaos|mischief|😈/i, url: notoAnim('1f608'), fallback: fluent3d('Fire', 'fire_3d.png'), emoji: '😈', motion: 'stk-flicker' },
  { re: /sleep|nap|yawn|snore|tired|bed|😴|🥱/i, url: notoAnim('1f634'), fallback: fluent3d('Crescent moon', 'crescent_moon_3d.png'), emoji: '😴', motion: 'stk-bob' },
  { re: /pink heart|soft pink|gentle|sweetheart|🩷/i, url: notoAnim('1fa77'), fallback: fluent3d('Sparkling heart', 'sparkling_heart_3d.png'), emoji: '🩷', motion: 'stk-beat' },
  { re: /blue heart|calm love|trust|deep|💙|🩵/i, url: notoAnim('1fa75'), fallback: fluent3d('Sparkling heart', 'sparkling_heart_3d.png'), emoji: '🩵', motion: 'stk-beat' },
  { re: /black heart|goth|dark|edgy|moody|🖤/i, url: notoAnim('1f5a4'), fallback: fluent3d('Broken heart', 'broken_heart_3d.png'), emoji: '🖤', motion: 'stk-beat' },
  { re: /white heart|pure|wholesome|innocent|🤍/i, url: notoAnim('1f90d'), fallback: fluent3d('Sparkling heart', 'sparkling_heart_3d.png'), emoji: '🤍', motion: 'stk-beat' },
  { re: /purple heart|royal|soul|dreamy|💜/i, url: notoAnim('1f49c'), fallback: fluent3d('Sparkling heart', 'sparkling_heart_3d.png'), emoji: '💜', motion: 'stk-beat' },
  { re: /green heart|nature|envy|healthy|💚/i, url: notoAnim('1f49a'), fallback: fluent3d('Seedling', 'seedling_3d.png'), emoji: '💚', motion: 'stk-beat' },
  { re: /butterfly|butterfl|flutter|🦋/i, url: notoAnim('1f98b'), fallback: fluent3d('Sparkling heart', 'sparkling_heart_3d.png'), emoji: '🦋', motion: 'stk-bob' },
  { re: /rainbow|color|happy|joy|🌈/i, url: notoAnim('1f308'), fallback: fluent3d('Sparkles', 'sparkles_3d.png'), emoji: '🌈', motion: 'stk-bob' },
  { re: /gift|present|surprise|bless|🎁/i, url: notoAnim('1f381'), fallback: fluent3d('Wrapped gift', 'wrapped_gift_3d.png'), emoji: '🎁', motion: 'stk-wobble' },
  { re: /seed|grow|new|fresh|begin|start|sprout|🌱/i, url: notoAnim('1f331'), fallback: fluent3d('Seedling', 'seedling_3d.png'), emoji: '🌱', motion: 'stk-bob' },
  { re: /love|heart|two hearts|sweet|couple|💕|❤️/i, url: notoAnim('1f495'), fallback: fluent3d('Sparkling heart', 'sparkling_heart_3d.png'), emoji: '💕', motion: 'stk-beat' },
  { re: /hundred|100|real|solid|loyal/i, url: notoAnim('1f4af'), fallback: fluent3d('Glowing star', 'glowing_star_3d.png'), emoji: '💯', motion: 'stk-flicker' },
];

function resolveVerdict3dEntry(verdictObj, fallbackId, fallbackEmoji) {
  if (verdictObj && typeof verdictObj === 'object') {
    const hay = [
      verdictObj.title || '',
      verdictObj.tagline || '',
      verdictObj.emoji || '',
      ...(Array.isArray(verdictObj.traits) ? verdictObj.traits : []),
      verdictObj.category || '',
    ].join(' ');
    const smart = VERDICT_SMART_3D.find((item) => item.re.test(hay));
    if (smart) return { url: smart.url, fallback: smart.fallback, emoji: verdictObj.emoji || smart.emoji, motion: smart.motion || stickerMotionClass(smart.url) };
  }
  const base = VERDICT_3D_ICONS[fallbackId] || { url: notoAnim('1f496'), fallback: fluent3d('Sparkling heart', 'sparkling_heart_3d.png'), emoji: fallbackEmoji || '✨', motion: 'stk-beat' };
  return { ...base, motion: base.motion || stickerMotionClass(base.url) };
}

const THEME_3D_STICKERS = {
  bubblegum: [
    { url: notoAnim('1fa77'), fallback: fluent3d('Sparkling heart', 'sparkling_heart_3d.png'), motion: 'stk-beat' },
    { url: notoAnim('1f388'), fallback: fluent3d('Ribbon', 'ribbon_3d.png'), motion: 'stk-bob' },
    { url: notoAnim('1f368'), fallback: fluent3d('Sparkles', 'sparkles_3d.png'), motion: 'stk-bob' },
    { url: notoAnim('1f353'), fallback: fluent3d('Red heart', 'red_heart_3d.png'), motion: 'stk-wobble' },
    { url: notoAnim('1f352'), fallback: fluent3d('Sparkling heart', 'sparkling_heart_3d.png'), motion: 'stk-wobble' },
    { url: notoAnim('1f369'), fallback: fluent3d('Sparkles', 'sparkles_3d.png'), motion: 'stk-spin-slow' },
    { url: notoAnim('1fa84'), fallback: fluent3d('Sparkles', 'sparkles_3d.png'), motion: 'stk-flicker' },
    { url: notoAnim('1f49f'), fallback: fluent3d('Heart with ribbon', 'heart_with_ribbon_3d.png'), motion: 'stk-beat' },
    { url: notoAnim('1f38a'), fallback: fluent3d('Party popper', 'party_popper_3d.png'), motion: 'stk-wobble' },
    { url: notoAnim('1f31f'), fallback: fluent3d('Glowing star', 'glowing_star_3d.png'), motion: 'stk-flicker' },
  ],
  anime: [
    { url: notoAnim('1f338'), fallback: fluent3d('Cherry blossom', 'cherry_blossom_3d.png'), motion: 'stk-bob' },
    { url: notoAnim('1f331'), fallback: fluent3d('Seedling', 'seedling_3d.png'), motion: 'stk-bob' },
    { url: notoAnim('1f343'), fallback: fluent3d('Seedling', 'seedling_3d.png'), motion: 'stk-bob' },
    { url: notoAnim('1f340'), fallback: fluent3d('Seedling', 'seedling_3d.png'), motion: 'stk-wobble' },
    { url: notoAnim('1f361'), fallback: fluent3d('Sparkles', 'sparkles_3d.png'), motion: 'stk-wobble' },
    { url: notoAnim('1f9cb'), fallback: fluent3d('Teacup without handle', 'teacup_without_handle_3d.png'), motion: 'stk-wobble' },
    { url: notoAnim('1f341'), fallback: fluent3d('Cherry blossom', 'cherry_blossom_3d.png'), motion: 'stk-bob' },
    { url: notoAnim('1f98a'), fallback: fluent3d('Cat face', 'cat_face_3d.png'), motion: 'stk-bob' },
    { url: notoAnim('1f38a'), fallback: fluent3d('Party popper', 'party_popper_3d.png'), motion: 'stk-flicker' },
    { url: notoAnim('1f375'), fallback: fluent3d('Teacup without handle', 'teacup_without_handle_3d.png'), motion: 'stk-wobble' },
  ],
  cafe: [
    { url: notoAnim('2615'),  fallback: fluent3d('Hot beverage', 'hot_beverage_3d.png'), motion: 'stk-wobble' },
    { url: notoAnim('1fad6'), fallback: fluent3d('Teacup without handle', 'teacup_without_handle_3d.png'), motion: 'stk-wobble' },
    { url: notoAnim('1f31d'), fallback: fluent3d('Crescent moon', 'crescent_moon_3d.png'), motion: 'stk-bob' },
    { url: notoAnim('1fa90'), fallback: fluent3d('Comet', 'comet_3d.png'), motion: 'stk-spin-slow' },
    { url: notoAnim('1f377'), fallback: fluent3d('Hot beverage', 'hot_beverage_3d.png'), motion: 'stk-wobble' },
    { url: notoAnim('1f3b7'), fallback: fluent3d('Musical notes', 'musical_notes_3d.png'), motion: 'stk-wobble' },
    { url: notoAnim('1f4f8'), fallback: fluent3d('Sparkles', 'sparkles_3d.png'), motion: 'stk-flicker' },
    { url: notoAnim('1f989'), fallback: fluent3d('Crescent moon', 'crescent_moon_3d.png'), motion: 'stk-bob' },
    { url: notoAnim('1f36a'), fallback: fluent3d('Hot beverage', 'hot_beverage_3d.png'), motion: 'stk-wobble' },
    { url: notoAnim('1f331'), fallback: fluent3d('Seedling', 'seedling_3d.png'), motion: 'stk-bob' },
  ],
};

function themeMiniStickersHtml(count = 2, cls = 'ag-theme-float-strip') {
  const list = (THEME_3D_STICKERS[state.theme] || THEME_3D_STICKERS.bubblegum).slice(0, count);
  return `<div class="${esc(cls)}" aria-hidden="true">${list.map((item, i) => {
    const fbSrc = item.fallback ? ` data-fallback-src="${esc(item.fallback)}"` : '';
    return `<span class="ag-tf ag-tf-${i + 1}"><img class="vc-stk-img ${item.motion}" src="${esc(item.url)}" alt="" decoding="async" referrerpolicy="no-referrer"${fbSrc} data-hide-on-error="1" /></span>`;
  }).join('')}</div>`;
}

// Build up to 8 deduplicated live animated ambient stickers tailored to ANY custom title, tagline & vibe
function resolveVerdictAmbientStickers(verdictObj = null, theme = state.theme, max = 8) {
  const seen = new Set();
  const out = [];
  // Keep the centerpiece hero icon distinct from the surrounding ambient field when possible
  const heroUrl = verdictObj ? resolveVerdict3dEntry(verdictObj, verdictObj.id, verdictObj.emoji)?.url : '';
  const push = (item, allowHero = false) => {
    if (!item || !item.url || seen.has(item.url) || out.length >= max) return;
    if (!allowHero && heroUrl && item.url === heroUrl) return;
    seen.add(item.url);
    out.push({
      url: item.url,
      fallback: item.fallback || '',
      motion: item.motion || stickerMotionClass(item.url),
    });
  };
  if (verdictObj && typeof verdictObj === 'object') {
    const hay = [
      verdictObj.title || '',
      verdictObj.tagline || '',
      verdictObj.unspoken_truth || '',
      verdictObj.emoji || '',
      ...(Array.isArray(verdictObj.traits) ? verdictObj.traits : []),
      verdictObj.category || '',
    ].join(' ');
    for (const item of VERDICT_SMART_3D) {
      if (item.re.test(hay)) push(item);
      if (out.length >= max) break;
    }
    if (verdictObj.id && VERDICT_3D_ICONS[verdictObj.id]) push(VERDICT_3D_ICONS[verdictObj.id]);
  }
  const themeList = THEME_3D_STICKERS[theme] || THEME_3D_STICKERS.bubblegum;
  for (const t of themeList) push(t, true);
  return out.slice(0, max);
}

function verdict3dHtml(id, fallbackEmoji = '✨', cls = 'verdict-3d-emoji', verdictObj = null) {
  const entry = verdictObj ? resolveVerdict3dEntry(verdictObj, id, fallbackEmoji) : VERDICT_3D_ICONS[id];
  const emo = esc(fallbackEmoji || entry?.emoji || '✨');
  const motion = entry?.motion || stickerMotionClass(entry?.url || emo);
  const safeCls = esc(`${cls} ${motion}`);
  if (!entry) return `<span class="${esc(cls)}-fallback ${motion}">${emo}</span>`;
  const fbSrc = entry.fallback ? ` data-fallback-src="${esc(entry.fallback)}"` : '';
  return `<img class="${safeCls}" src="${esc(entry.url)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer"${fbSrc} data-fallback-cls="${esc(cls)}-fallback" data-fallback-emoji="${emo}" />`;
}

function verdictCornerStickersHtml(verdictObj = null, theme = state.theme) {
  const list = resolveVerdictAmbientStickers(verdictObj, theme, 8);
  return `<div class="verdict-corner-stickers" aria-hidden="true">${list.map((item, i) => {
    const fbSrc = item.fallback ? ` data-fallback-src="${esc(item.fallback)}"` : '';
    return `<span class="vc-stk vc-stk-${i + 1}"><img class="vc-stk-img ${item.motion}" src="${esc(item.url)}" alt="" decoding="async" referrerpolicy="no-referrer"${fbSrc} data-hide-on-error="1" /></span>`;
  }).join('')}</div>`;
}

// Live animated Google Noto WebP stickers for Report chapter headings — 100% HTTP-200 verified, zero dead 404s!
const CHAPTER_3D_MAP = [
  // Money / finance first so "never-ending money" never falls into breakup/end/heart
  { re: /\b(?:money|cash|expense|expenses|bill|bills|rent|ticket|tickets|upi|paytm|gpay|phonepe|paid|pay|payment|payments|transfer|transfers|fund|funds|budget|salary|debt|owe|owed|lend|loan|split|spend|spending|spent|cost|price|rupee|rupees|dollar|dollars|bucks|paisa|paise|kharcha|wallet|bank|refund|balance|due|pending\s+funds|finances?|financial)\b|[💸💰💵🤑₹$€£]/i, url: notoAnim('1f4b8'), fallback: fluent3d('Money with wings', 'money_with_wings_3d.png'), motion: 'stk-bob' },
  // Birthday / cake distinct from gift and party
  { re: /\b(?:birthday|bday|b-day|cake|candles?|wish\s+you\s+a\s+happy|anniversary)\b|[🎂🧁]/i, url: notoAnim('1f382'), fallback: fluent3d('Birthday cake', 'birthday_cake_3d.png'), motion: 'stk-wobble' },
  { re: /\b(?:gift|gifts|present|presents|surprise|unbox)\b|[🎁]/i, url: notoAnim('1f381'), fallback: fluent3d('Wrapped gift', 'wrapped_gift_3d.png'), motion: 'stk-wobble' },
  { re: /\b(?:party|celebrat\w*|confetti|toast|cheers|festiv\w*|diwali|holi|eid|christmas|new\s+year)\b|[🎉🎊🥳]/i, url: notoAnim('1f389'), fallback: fluent3d('Party popper', 'party_popper_3d.png'), motion: 'stk-wobble' },
  { re: /\b(?:travel\w*|trip|trips|flight|flights|airport|vacation|holiday|abroad|luggage)\b|[✈️🛫]/i, url: notoAnim('2708_fe0f'), fallback: fluent3d('Airplane', 'airplane_3d.png'), motion: 'stk-bob' },
  { re: /\b(?:train|station|road\s*trip|drive|car|commute|distance|city|country|timezone|map)\b|[🚗🚂🌍🗺️]/i, url: notoAnim('1f697'), fallback: fluent3d('World map', 'world_map_3d.png'), motion: 'stk-bob' },
  { re: /\b(?:boba|bubble\s*tea|matcha|milk\s*tea)\b|[🧋]/i, url: notoAnim('1f9cb'), fallback: fluent3d('Teacup without handle', 'teacup_without_handle_3d.png'), motion: 'stk-wobble' },
  { re: /\b(?:chai|coffee|tea|cafe|café|latte|espresso|morning|mug)\b|[☕🍵🫖]/i, url: notoAnim('1fad6'), fallback: fluent3d('Hot beverage', 'hot_beverage_3d.png'), motion: 'stk-wobble' },
  { re: /\b(?:sweet|dessert|ice\s*cream|cookie|donut|doughnut|candy|treat|bakery)\b|[🍦🍨🍪🍩]/i, url: notoAnim('1f368'), fallback: fluent3d('Sparkles', 'sparkles_3d.png'), motion: 'stk-wobble' },
  { re: /\b(?:food|khana|dinner|lunch|breakfast|eat|eating|ate|paneer|hostel|cook|cooking|meal|hungry|pizza|pasta|maggi|biryani|snack|restaurant)\b|[🍲🍛🍕🍜🍽️]/i, url: notoAnim('1f35c'), fallback: fluent3d('Steaming bowl', 'steaming_bowl_3d.png'), motion: 'stk-wobble' },
  { re: /\b(?:moon|night|nights|sleep|sleeping|asleep|insomnia|midnight|late[- ]night|3\s*am|2\s*am|4\s*am|1\s*am|awake)\b|[🌙😴🌃]/i, url: notoAnim('1f31d'), fallback: fluent3d('Crescent moon', 'crescent_moon_3d.png'), motion: 'stk-bob' },
  { re: /\b(?:grow|growth|bloom|blossom|flower|plant|fresh\s*start|new\s*chapter|heal|healing|better|recovery)\b|[🌱🌿🌸🌷🪷]/i, url: notoAnim('1f331'), fallback: fluent3d('Seedling', 'seedling_3d.png'), motion: 'stk-bob' },
  { re: /\b(?:luck|lucky|clover|chance|fate|coincidence|serendipity)\b|[🍀]/i, url: notoAnim('1f340'), fallback: fluent3d('Seedling', 'seedling_3d.png'), emoji: '🍀', motion: 'stk-wobble' },
  { re: /\b(?:rain|storm|monsoon|umbrella|cry|cried|crying|tears|sad|cloud)\b|[🌧️☔💧😭]/i, url: notoAnim('1f327_fe0f'), fallback: fluent3d('Umbrella with rain drops', 'umbrella_with_rain_drops_3d.png'), motion: 'stk-bob' },
  { re: /\b(?:autumn|season|change|shift|drift|drifting|fade|fading|moving\s+on)\b|[🍂🍁🍃]/i, url: notoAnim('1f341'), fallback: fluent3d('Seedling', 'seedling_3d.png'), motion: 'stk-bob' },
  { re: /\b(?:roller\s*coaster|up\s+and\s+down|highs?\s+and\s+lows?|emotional|turbulent)\b|[🎢]/i, url: notoAnim('1f3a2'), fallback: fluent3d('Tornado', 'tornado_3d.png'), motion: 'stk-wobble' },
  { re: /\b(?:clock|alarm|time|timing|late|wait|waiting|delay|delays|hour|hours|minute|minutes|schedule|deadline|overdue)\b|[⏰🕒⌚]/i, url: notoAnim('23f0'), fallback: fluent3d('Alarm clock', 'alarm_clock_3d.png'), motion: 'stk-wobble' },
  { re: /\b(?:hourglass|slow|patient|patience|countdown|endless|waiting\s+game)\b|[⏳⌛]/i, url: notoAnim('23f3'), fallback: fluent3d('Hourglass not done', 'hourglass_not_done_3d.png'), motion: 'stk-wobble' },
  { re: /\b(?:loop|loops|cycle|cycles|repeat|repeating|pattern|patterns|habit|habits|routine|ritual|orbit|universe|cosmic)\b|[🔁🔄🪐]/i, url: notoAnim('1fa90'), fallback: fluent3d('Counterclockwise arrows button', 'counterclockwise_arrows_button_3d.png'), motion: 'stk-spin-slow' },
  { re: /\b(?:yarn|thread|knot|tangle|tangled|web|string|mess|messy|twist|twisted|chaos|spiral)\b|[🧶🌪️]/i, url: notoAnim('1f32a_fe0f'), fallback: fluent3d('Yarn', 'yarn_3d.png'), motion: 'stk-spin-slow' },
  { re: /\b(?:heartbreak|broken\s*heart|break[- ]?up|broke\s+up|split\s+up|goodbye|farewell|falling\s+apart|walked\s+away|ended\s+it|hurt|ache)\b|[💔]/i, url: notoAnim('1f494'), fallback: fluent3d('Broken heart', 'broken_heart_3d.png'), motion: 'stk-beat' },
  { re: /\b(?:fight|fights|fighting|argu\w*|conflict|tension|heated|flame|roast|intense|clash|explod\w*|burn|burning)\b|[🔥]/i, url: notoAnim('1f525'), fallback: fluent3d('Fire', 'fire_3d.png'), motion: 'stk-flicker' },
  { re: /\b(?:stormy|lightning|electric|shock|spark|trigger|snap)\b|[⚡🌩️]/i, url: notoAnim('1f329_fe0f'), fallback: fluent3d('Cloud with lightning', 'cloud_with_lightning_3d.png'), motion: 'stk-flicker' },
  { re: /\b(?:mask|masks|theater|theatre|drama|dramatic|pretend|persona|stage|acting|double\s+life)\b|[🎭]/i, url: notoAnim('1f3ad'), fallback: fluent3d('Performing arts', 'performing_arts_3d.png'), motion: 'stk-wobble' },
  { re: /\b(?:secret|secrets|whisper|hush|hidden|private|confess|confession)\b|[🤫🫣]/i, url: notoAnim('1f92b'), fallback: fluent3d('Locked', 'locked_3d.png'), motion: 'stk-wobble' },
  { re: /\b(?:ghost|ghosted|ghosting|vanish|vanished|disappear\w*|silent|silence|unseen|read\s+receipt|left\s+on\s+read)\b|[👻]/i, url: notoAnim('1f47b'), fallback: fluent3d('Ghost', 'ghost_3d.png'), motion: 'stk-bob' },
  { re: /\b(?:lock|locked|block|blocked|boundary|boundaries|closed|guard|guarded|privacy)\b|[🔒🔐]/i, url: notoAnim('1f512'), fallback: fluent3d('Locked', 'locked_3d.png'), motion: 'stk-bob' },
  { re: /\b(?:key|keys|unlock|truth|reveal|clue|clues|answer|honest|honesty|open\s+up|real\s+talk|magic)\b|[🔑🗝️🪄]/i, url: notoAnim('1fa84'), fallback: fluent3d('Key', 'key_3d.png'), motion: 'stk-flicker' },
  { re: /\b(?:laugh|laughs|laughing|funny|joke|jokes|meme|memes|reel|reels|lol|humor|humour|sarcasm|banter|comedy|teas\w*)\b|[😂🤣😆]/i, url: notoAnim('1f923'), fallback: fluent3d('Face with tears of joy', 'face_with_tears_of_joy_3d.png'), motion: 'stk-wobble' },
  { re: /\b(?:music|song|songs|spotify|playlist|blend|lyric|lyrics|concert|sing|singing|jazz|sax)\b|[🎵🎶🎧🎷]/i, url: notoAnim('1f3b6'), fallback: fluent3d('Musical notes', 'musical_notes_3d.png'), motion: 'stk-bob' },
  { re: /\b(?:photo|photos|picture|pictures|pic|pics|selfie|camera|snap|memories|album)\b|[📸📷]/i, url: notoAnim('1f4f8'), fallback: fluent3d('Sparkles', 'sparkles_3d.png'), motion: 'stk-flicker' },
  { re: /\b(?:movie|movies|film|films|cinema|show|shows|series|episode|netflix|watch\s+party|plot|scene|scenes)\b|[🎬🍿]/i, url: notoAnim('1f3ac'), fallback: fluent3d('Clapper board', 'clapper_board_3d.png'), motion: 'stk-wobble' },
  { re: /\b(?:game|games|gaming|gamer|lobby|match|score|arcade)\b|[🎮👾🎲]/i, url: notoAnim('1f47e'), fallback: fluent3d('Video game', 'video_game_3d.png'), motion: 'stk-bob' },
  { re: /\b(?:win|wins|winner|proud|victory|best|peak|champ|milestone|achieved|result|results)\b|[🏆🥇]/i, url: notoAnim('1f947'), fallback: fluent3d('Trophy', 'trophy_3d.png'), motion: 'stk-wobble' },
  { re: /\b(?:book|books|exam|exams|study|studying|college|school|class|classes|notes|viva|homework|test|tests|revision)\b|[📚📖📝🎓]/i, url: notoAnim('1f4da'), fallback: fluent3d('Books', 'books_3d.png'), motion: 'stk-bob' },
  { re: /\b(?:work|working|project|projects|code|coding|laptop|build|building|job|office|career|startup|meeting|tech)\b|[💻💼🤖]/i, url: notoAnim('1f916'), fallback: fluent3d('Laptop', 'laptop_3d.png'), motion: 'stk-wobble' },
  { re: /\b(?:phone|call|calls|calling|voice\s+note|facetime|video\s+call|screen|whatsapp|instagram|telegram|dm|dms|app|burner|notif|ping)\b|[📱☎️📞🔔]/i, url: notoAnim('1f514'), fallback: fluent3d('Mobile phone', 'mobile_phone_3d.png'), motion: 'stk-wobble' },
  { re: /\b(?:family|home|mom|mum|mother|dad|father|sister|brother|sibling|parents?|ghar|beta|beti|household)\b|[🏡🏠]/i, url: notoAnim('1f3e0'), fallback: fluent3d('House with garden', 'house_with_garden_3d.png'), motion: 'stk-bob' },
  { re: /\b(?:friend|friends|bestie|besties|squad|team|crew|trust|promise|promises|bond|support|rescue|repair|makeup|sorry|apolog\w*)\b|[🤝]/i, url: notoAnim('1f91d'), fallback: fluent3d('Handshake', 'handshake_3d.png'), motion: 'stk-wobble' },
  { re: /\b(?:mail|letter|letters|email|emails|envelope|note)\b|[📩✉️💌]/i, url: notoAnim('1f48c'), fallback: fluent3d('Envelope with arrow', 'envelope_with_arrow_3d.png'), motion: 'stk-beat' },
  { re: /\b(?:speech|talk|talking|words?|say|saying|quote|quotes|reply|replies|message|messages|convo|conversation|chat|chats|text|texts|texting)\b|[💬💭🗨️]/i, url: notoAnim('1f4ac'), fallback: fluent3d('Speech balloon', 'speech_balloon_3d.png'), motion: 'stk-bob' },
  { re: /\b(?:heart|love|loving|crush|romance|romantic|affection|miss\s+you|missing|obsession|passion|adore|sweetheart|care|caring|warmth|feeling|feelings)\b|[❤️💕💗💘💖💞🥰😍]/i, url: notoAnim('1f496'), fallback: fluent3d('Sparkling heart', 'sparkling_heart_3d.png'), motion: 'stk-beat' },
  { re: /\b(?:star|stars|spark|dream|dreams|hope|bright|future|wish|wishes|glow)\b|[🌟⭐✨]/i, url: notoAnim('1f31f'), fallback: fluent3d('Glowing star', 'glowing_star_3d.png'), motion: 'stk-flicker' },
];

const CHAPTER_VARIETY_POOL = [
  { url: notoAnim('1f331'), fallback: fluent3d('Seedling', 'seedling_3d.png'), motion: 'stk-bob' },
  { url: notoAnim('1f98b'), fallback: fluent3d('Sparkling heart', 'sparkling_heart_3d.png'), motion: 'stk-bob' },
  { url: notoAnim('1fa90'), fallback: fluent3d('Comet', 'comet_3d.png'), motion: 'stk-spin-slow' },
  { url: notoAnim('1f340'), fallback: fluent3d('Seedling', 'seedling_3d.png'), motion: 'stk-wobble' },
  { url: notoAnim('1f338'), fallback: fluent3d('Cherry blossom', 'cherry_blossom_3d.png'), motion: 'stk-bob' },
  { url: notoAnim('1f31f'), fallback: fluent3d('Glowing star', 'glowing_star_3d.png'), motion: 'stk-flicker' },
  { url: notoAnim('1fa84'), fallback: fluent3d('Sparkles', 'sparkles_3d.png'), motion: 'stk-flicker' },
  { url: notoAnim('1f4f8'), fallback: fluent3d('Sparkles', 'sparkles_3d.png'), motion: 'stk-flicker' },
  { url: notoAnim('1f343'), fallback: fluent3d('Seedling', 'seedling_3d.png'), motion: 'stk-bob' },
  { url: notoAnim('1f49f'), fallback: fluent3d('Heart with ribbon', 'heart_with_ribbon_3d.png'), motion: 'stk-beat' },
];

function chapter3dStickerHtml(emoji = '✨', title = '', usedSet = null, slotIdx = 0) {
  // Always match the chapter TITLE first so a generic AI emoji (like ❤️) never overrides e.g. Birthday or Money
  const titleText = String(title || '').trim();
  const emojiText = String(emoji || '').trim();
  let hit = (titleText && CHAPTER_3D_MAP.find((item) => item.re.test(titleText) && (!usedSet || !usedSet.has(item.url))))
    || (emojiText && CHAPTER_3D_MAP.find((item) => item.re.test(emojiText) && (!usedSet || !usedSet.has(item.url))));
  if (!hit) {
    // Rotate through distinct vibrant animated stickers instead of repeating generic sparkles!
    for (let i = 0; i < CHAPTER_VARIETY_POOL.length; i++) {
      const cand = CHAPTER_VARIETY_POOL[(slotIdx + i) % CHAPTER_VARIETY_POOL.length];
      if (!usedSet || !usedSet.has(cand.url)) { hit = cand; break; }
    }
  }
  const url = hit ? hit.url : notoAnim('2728');
  const fallback = hit ? hit.fallback : fluent3d('Sparkles', 'sparkles_3d.png');
  const motion = hit ? hit.motion : 'stk-spin-slow';
  if (usedSet) usedSet.add(url);
  const emo = esc(emojiText || '✨');
  return `<img class="br-chapter-sticker ${motion}" src="${esc(url)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-fallback-src="${esc(fallback)}" data-fallback-cls="br-chapter-sticker-fallback" data-fallback-emoji="${emo}" />`;
}

const ROULETTE_ITEMS = [
  { id: 'home-base',          label: 'Home Base & Daily Check-Ins', emoji: '🏡' },
  { id: 'khana-hotline',      label: 'The "Did You Eat?" Hotline', emoji: '🍲' },
  { id: 'family-advice',      label: 'Life Advisor & Safe Space', emoji: '🌼' },
  { id: 'family-anchor',      label: 'Short Texts, Big Care', emoji: '☎️' },
  { id: 'chaotic-besties',    label: 'Chaotic Besties', emoji: '⚡' },
  { id: 'reel-merchants',     label: 'Laugh & Meme Merchants', emoji: '😂' },
  { id: 'plan-makers',        label: 'Weekend Plan Architects', emoji: '🗺️' },
  { id: 'exam-warriors',      label: 'Deadline Survival Partners', emoji: '📚' },
  { id: 'notes-network',      label: 'The Study & Updates Channel', emoji: '📝' },
  { id: 'build-duo',          label: 'Brainstorm & Build Duo', emoji: '💻' },
  { id: 'night-owls',         label: '3 AM Overthinkers', emoji: '🌙' },
  { id: 'senpai-kohai',       label: 'Essay Writer & One-Line Reactor', emoji: '🎭' },
  { id: 'should-get-married', label: 'Just Get Married Already', emoji: '💘' },
  { id: 'goodnight-ritual',   label: 'Goodmorning–Goodnight Ritual', emoji: '🌅' },
  { id: 'soft-launch',        label: 'Soft-Launch Specialists', emoji: '🌸' },
  { id: 'old-married',        label: 'Old Married Couple', emoji: '☕' },
  { id: 'quick-checkin',      label: 'No-Fluff Check-In Crew', emoji: '🤝' },
];

let activeSparklerStop = null;
let verdictSpinTimer = 0;
let verdictRevealTimer = 0;
let verdictPopTimer = 0;

function cancelVerdictEffects() {
  if (verdictSpinTimer) { clearTimeout(verdictSpinTimer); verdictSpinTimer = 0; }
  if (verdictRevealTimer) { clearTimeout(verdictRevealTimer); verdictRevealTimer = 0; }
  if (verdictPopTimer) { clearTimeout(verdictPopTimer); verdictPopTimer = 0; }
  if (activeSparklerStop) { activeSparklerStop(); activeSparklerStop = null; }
}

const DEFAULT_WORKER_URL = 'https://afterglow-ai-worker.afterglow-web.workers.dev';
const persistSavedGemini = localStorage.getItem('ag_persist_gemini_key') === 'true';
const savedEngine = localStorage.getItem('ag_engine');
const defaultEngine = savedEngine && savedEngine !== 'auto' ? savedEngine : 'auto';
const rawSavedTheme = localStorage.getItem('ag_theme_v90');
const initialTheme = BASE_THEME_IDS.includes(rawSavedTheme) ? rawSavedTheme : 'bubblegum';

const state = {
  parsed: null,
  participants: [],
  setup: null,
  skeleton: null,
  savedArchive: null,
  tab: 'story',
  search: '',
  moodFilter: 'all',
  theme: initialTheme,
  baseTheme: initialTheme,
  verdictRevealed: false,
  verdictAnimating: false,
  verdictJustRevealed: false,
  verdictSpinItem: ROULETTE_ITEMS[0],
  quizAnswers: {},
  quizSubmitted: false,
  quizBusy: false,
  quizRound: 0,
  quizSeenPrompts: [],
  quizJustShuffled: false,
  quizLastPickId: '',
  splashIdx: 0,
  guidePlatform: 'whatsapp',
  selectedDate: null,
  graphRange: 'all',
  urlBusy: false,
  uploadError: null,
  engine: defaultEngine,
  workerUrl: localStorage.getItem('ag_worker_url') || DEFAULT_WORKER_URL,
  persistGeminiKey: persistSavedGemini,
  geminiKey: (persistSavedGemini ? localStorage.getItem('ag_gemini_key') : '') || '',
  localReadingBusy: false,
  localReadingAbort: null,
  localReadingStatus: '',
  localReadingProgress: 0,
  localReadingDate: null,
  localReadingProvider: 'chrome',
  localCapabilities: null,
  localChecking: false,
  localPanelOpen: !window.matchMedia('(max-width: 640px)').matches,
  aiBusy: false,
  aiStatus: '',
  aiPct: 0,
  aiAbort: null,
  oracleLog: [],
  oraclePersona: 'oracle',
  oracleBusy: false,
  oracleAbort: null,
  museOpen: false,
  pendingAiAction: null,
  showAiSettings: false,
  showClipboardModal: false,
  scanError: null,
  mailStep: 'email', // 'email' | 'otp' | 'sent'
  mailAddress: '',
  mailOtpDigits: ['', '', '', '', '', ''],
  mailChallenge: '',
  mailVerifiedToken: '',
  mailBusy: false,
  mailStatus: '',
  mailStatusKind: '',
  mailUnconfigured: false,
  walkthroughStep: 0, // 0 = hidden, 1..7 = steps, 8 = thinking/burst finale
  walkthroughBurst: false,
  walkthroughExpanded: {},
  timelineLimit: 25,
  daysGridLimit: 60,
  monthFilter: 'all',
  _archiveGen: 0,
  _quizDealTimer: 0,
  modeOverride: 'auto',
  partnerFilter: 'all',
  phraseOverrides: (() => { try { return JSON.parse(localStorage.getItem('ag_phrase_overrides') || '{}'); } catch { return {}; } })(),
  dismissedInsights: (() => { try { return JSON.parse(localStorage.getItem('ag_dismissed_insights') || '[]'); } catch { return []; } })(),
  threadSearch: '',
  zipThreadBusy: false,
  parsingBusy: false,
  edMessagesLoading: false,
  scanState: null,
  cachedReportKey: '',
  cachedEditorial: null,
  cachedDeepReport: null,
  cachedMirrorReport: null,
  mirrorVoice: 'mirror',
  mirrorContextOpen: false,
  mirrorSetupOpen: false,
  mirrorBusy: false,
  mirrorStatus: '',
  mirrorAbort: null,
  editorialBusy: false,
  editorialStatus: '',
  editorialPct: 0,
  surpriseBusy: false,
  surprisePick: null,
  seenSurpriseDates: [],
};

/* ---------- Utilities ---------- */
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function formatOracleText(txt) {
  return esc(txt)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\[\[(\d{4}-\d{2}-\d{2})\]\]/g, '<button type="button" class="date-chip" data-jump="$1">$1</button>');
}

function isMobileViewport() {
  return typeof window !== 'undefined' && Boolean(window.matchMedia?.('(max-width: 640px)').matches);
}

function escapeRegExp(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildNameHighlightRegex(youName, partnerName) {
  const candidates = new Set();
  for (const raw of [youName, partnerName, 'Umbra']) {
    const clean = String(raw || '').trim();
    if (!clean || clean.length < 2) continue;
    const lower = clean.toLowerCase();
    if (lower === 'you' || lower === 'me' || lower === 'them' || lower === 'other' || lower === 'partner') continue;
    candidates.add(clean);
    const firstWord = clean.split(/\s+/)[0];
    if (firstWord && firstWord.length >= 3 && !['the', 'and', 'you', 'chat', 'user'].includes(firstWord.toLowerCase())) {
      candidates.add(firstWord);
    }
  }
  if (!candidates.size) return null;
  const alts = [...candidates]
    .sort((a, b) => b.length - a.length)
    .map((n) => escapeRegExp(esc(n)));
  return new RegExp(`(?<![A-Za-z0-9_])(${alts.join('|')})(?![A-Za-z0-9_])`, 'gi');
}

function highlightMobileNames(escapedText, youName, partnerName) {
  const re = buildNameHighlightRegex(youName, partnerName);
  if (!re) return escapedText;
  return escapedText.replace(re, '<span class="hl-name">$1</span>');
}

function formatMobileMomentHtml(rawMoment, youName, partnerName) {
  const escaped = esc(rawMoment || '');
  const youLower = String(youName || '').trim().toLowerCase();
  const formatted = escaped.replace(
    /(\[\d{1,2}:\d{2}(?::\d{2})?(?:\s*[APap][Mm])?\])?\s*([A-Za-z0-9_.'\s-]{1,28}):\s*/g,
    (full, ts, speaker) => {
      const spClean = String(speaker || '').trim();
      const spLower = spClean.toLowerCase();
      if (!ts && spClean.split(/\s+/).length > 2) return full;
      const isYou = spLower === 'you' || (youLower && spLower === youLower);
      const spCls = isYou ? 'mm-speaker mm-you' : 'mm-speaker mm-partner';
      const tsHtml = ts ? `<span class="mm-time">${ts}</span> ` : '';
      return `${tsHtml}<span class="${spCls}">${spClean}:</span> `;
    }
  );
  // Highlight names only outside the tags we just injected.
  const tagged = formatted.replace(/(<[^>]+>)|([^<]+)/g, (m, tag, txt) => (tag ? tag : highlightMobileNames(txt, youName, partnerName)));
  return `<span class="mm-text">${tagged}</span><span class="ctx-dot" aria-hidden="true"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg></span>`;
}

function renderInlineCtxDrawerHtml(items, youName, partnerName) {
  const youLower = String(youName || '').trim().toLowerCase();
  const rows = items.map((x) => {
    const sender = String(x.sender || x.s || '');
    const time = String(x.time || x.t || '');
    const text = String(x.text ?? x.m ?? '');
    const isHit = Boolean(x.isHit ?? x.hit);
    const spLower = sender.trim().toLowerCase();
    const isYou = spLower === 'you' || (youLower && spLower === youLower);
    const sc = isYou ? 'cs-you' : 'cs-samah';
    const spLabel = isYou ? 'YOU' : sender.toUpperCase();
    const tHtml = time ? `<span class="cs-t">[${esc(time)}]</span>` : '';
    return `<div class="m-ctx-msg ${isHit ? 'hit' : ''}">${tHtml}<span class="${sc}">${esc(spLabel)}:</span> ${highlightMobileNames(esc(text), youName, partnerName)}</div>`;
  }).join('');
  return `<div class="m-ctx-head"><span>Surrounding conversation</span><span>${items.length} messages</span></div>${rows}<button type="button" class="m-ctx-expand">Open full conversation ↗</button>`;
}

function renderNarrativeWithQuotes(text, dateStr, contexts, opts = {}) {
  const safeDate = esc(dateStr || '');
  const { youName = '', partnerName = '', splitBeats = false } = opts;
  const rawInput = String(text || '').replace(/\(\s*(['"“][^'"”]{7,140}['"”])\s*\)/g, '$1');
  const escaped = esc(rawInput);
  const hl = (s) => highlightMobileNames(s, youName, partnerName);
  const linkQuote = (delimOpen, delimClose, inner) => {
    const rawKey = inner
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .trim();
    const hasCtx = contexts && Object.keys(contexts).some((k) => k === rawKey || k.includes(rawKey.slice(0, 24)));
    // Always link quotes >= 7 chars when raw messages exist (context viewer resolves by normalized text!)
    const canSearch = Boolean(hasCtx || (rawKey.length >= 7 && (state.parsed?.messages?.length || state.savedArchive?.messages?.length)));
    if (!canSearch) return `${delimOpen}${hl(inner)}${delimClose}`;
    return `<button type="button" class="q-chip" data-qdate="${safeDate}" data-qkey="${esc(rawKey)}">${delimOpen}${hl(inner)}${delimClose}</button>`;
  };
  const tokens = [];
  const withTokens = escaped
    .replace(/&quot;([^&"]{7,160}|(?:(?!&quot;).){7,160})&quot;/g, (_f, inner) => {
      const idx = tokens.push(linkQuote('“', '”', inner)) - 1;
      return `\u0000Q${idx}\u0000`;
    })
    .replace(/“([^“”]{7,160})”/g, (_f, inner) => {
      const idx = tokens.push(linkQuote('“', '”', inner)) - 1;
      return `\u0000Q${idx}\u0000`;
    })
    .replace(/&#39;((?:(?!&#39;).){7,140})&#39;/g, (_f, inner) => {
      const idx = tokens.push(linkQuote("'", "'", inner)) - 1;
      return `\u0000Q${idx}\u0000`;
    });
  const restore = (s) => hl(s).replace(/\u0000Q(\d+)\u0000/g, (_m, i) => tokens[Number(i)] || '');
  if (!splitBeats) return restore(withTokens);
  const sentences = withTokens.match(/[^.!?]+(?:[.!?]+(?:\s|$)|$)/g) || [withTokens];
  if (sentences.length <= 2) return restore(withTokens);
  const beats = [];
  for (let i = 0; i < sentences.length; i += 2) {
    beats.push(restore(sentences.slice(i, i + 2).join('').trim()));
  }
  return beats.join(' <span class="ag-m-br" aria-hidden="true"></span>');
}

function scoreColor(s) {
  if (s >= 8) return 'var(--tier-high)';
  if (s >= 6) return 'var(--tier-mid)';
  if (s >= 4) return 'var(--tier-low)';
  return 'var(--tier-dip)';
}

function scoreTier(s) {
  if (s >= 8) return 'high';
  if (s >= 6) return 'mid';
  if (s >= 4) return 'low';
  return 'dip';
}

function scoreRingHtml(score) {
  const s = Number(score) || 0;
  const pct = Math.max(0, Math.min(100, s * 10));
  const r = 16;
  const c = 2 * Math.PI * r;
  const offset = c - (pct / 100) * c;
  return `
    <div class="score-ring" title="Day score ${score}/10">
      <svg width="42" height="42" viewBox="0 0 42 42">
        <circle cx="21" cy="21" r="${r}" fill="none" stroke="var(--surface-2)" stroke-width="3.2" />
        <circle cx="21" cy="21" r="${r}" fill="none" stroke="${scoreColor(s)}" stroke-width="3.2"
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

function verdictEmoji(vId) {
  const map = {
    'home-base': '🏡', 'khana-hotline': '🍲', 'family-advice': '🌼', 'family-anchor': '☎️',
    'exam-warriors': '📚', 'notes-network': '📝', 'build-duo': '💻',
    'should-get-married': '💘', 'goodnight-ritual': '🌅', 'old-married': '☕', 'married-couple': '☕', 'soft-launch': '🌸',
    'night-owls': '🌙', 'reel-merchants': '😂', 'plan-makers': '🗺️', 'senpai-kohai': '🎭',
    'chaotic-besties': '⚡', 'quick-checkin': '🤝', 'solo-vault': '📓',
  };
  return map[vId] || '✨';
}

function moodMeta(s) {
  const vId = s?.verdict?.id;
  if (vId === 'khana-hotline') return { emoji: '🍲', title: 'Family care & meals', desc: 'Checking in on food, health, and home.', fx: ['🍲', '☕', '💛', '🏡'] };
  if (vId === 'home-base') return { emoji: '🏡', title: 'Home base check-ins', desc: 'Safe arrivals, daily care, and quick pings.', fx: ['🏡', '💛', '☎️', '✨'] };
  if (vId === 'family-advice') return { emoji: '🌼', title: 'Safe space & advice', desc: 'Thoughtful notes and steady reassurance.', fx: ['🌼', '💛', '✨', '🏡'] };
  if (vId === 'family-anchor') return { emoji: '☎️', title: 'Short texts, big care', desc: 'Crisp family pings — the rest happens on calls.', fx: ['☎️', '💛', '🏡', '✨'] };
  if (vId === 'exam-warriors') return { emoji: '📚', title: 'Deadline survival mode', desc: 'Late nights, projects, and crunch check-ins.', fx: ['📚', '☕', '⚡', '✨'] };
  if (vId === 'notes-network') return { emoji: '📝', title: 'Study & updates channel', desc: 'Links, notes, and concise work pings.', fx: ['📝', '📎', '✨', '💻'] };
  if (vId === 'build-duo') return { emoji: '💻', title: 'Brainstorm & build duo', desc: 'Steady back-and-forth on work or ideas.', fx: ['💻', '⚡', '🚀', '✨'] };
  if (vId === 'night-owls') return { emoji: '🌙', title: 'Late-night energy', desc: 'Most activity peaks after midnight.', fx: ['🌙', '✨', '⭐', '🦉'] };
  if (vId === 'should-get-married') return { emoji: '💘', title: 'High warmth', desc: 'Quick replies and strong affection cues.', fx: ['💘', '✨', '💌', '🌹'] };
  if (vId === 'goodnight-ritual') return { emoji: '🌅', title: 'Morning–night ritual', desc: 'Starting and ending the day together.', fx: ['🌅', '🌙', '✨', '💌'] };
  if (vId === 'soft-launch') return { emoji: '🌸', title: 'Soft & playful vibe', desc: 'Sweet check-ins and light teasing.', fx: ['🌸', '✨', '💌', '🎀'] };
  if (vId === 'senpai-kohai') return { emoji: '🎭', title: 'Asymmetric pacing', desc: 'One writes stories, the other reacts.', fx: ['🎭', '📓', '✨', '🎀'] };
  if (vId === 'old-married' || vId === 'married-couple') return { emoji: '☕', title: 'Cozy balance', desc: 'Steady rhythm and everyday banter.', fx: ['☕', '🕯️', '🍞', '✨'] };
  if (vId === 'reel-merchants') return { emoji: '😂', title: 'Laugh & meme crew', desc: 'Mostly jokes, reels, and media drops.', fx: ['😂', '🔥', '✨', '💀'] };
  if (vId === 'plan-makers') return { emoji: '🗺️', title: 'Weekend planners', desc: 'Coordinating meetups, trips, and times.', fx: ['🗺️', '☕', '✨', '📅'] };
  if (vId === 'chaotic-besties') return { emoji: '⚡', title: 'Fast chaotic bursts', desc: 'Lots of multi-text ping-pong.', fx: ['⚡', '🔥', '😂', '💥'] };
  if (vId === 'solo-vault') return { emoji: '📓', title: 'Personal notebook', desc: 'Reminders, thoughts, and saved links.', fx: ['📓', '✏️', '💭', '✨'] };
  return { emoji: '🤝', title: 'Crisp everyday check-ins', desc: 'Direct back-and-forth with low fluff.', fx: ['🤝', '☕', '✨', '⭐'] };
}

function hydrateArchive(skel, rawMessages = []) {
  if (!skel?.days?.length) return skel;
  if (rawMessages.length && skel.sceneVersion !== SCENE_VERSION) {
    const byDate = new Map();
    for (const m of rawMessages) {
      if (m.isMediaOnly) continue;
      if (skel.meta?.partnerFilter && skel.meta.partnerFilter !== 'all' &&
          m.sender !== skel.meta.youName && m.sender !== skel.meta.partnerFilter) continue;
      if (!byDate.has(m.date)) byDate.set(m.date, []);
      byDate.get(m.date).push(m);
    }
    for (const d of skel.days) {
      if (d.aiEnriched) continue;
      const messages = byDate.get(d.date);
      if (!messages?.length) continue;
      d.contexts ||= {};
      const prior = d.synthesis;
      Object.assign(d, buildDailySceneReading(messages, skel.meta.youName, skel.meta.partnerName, d.contexts));
      if (prior?.source === 'local-model') {
        d.synthesis = prior;
        d.reading = prior.summary || d.reading;
        d.you_text = prior.perspectives?.find(p => p.sender === skel.meta.youName)?.text || d.you_text;
        d.partner_text = prior.perspectives?.find(p => p.sender === skel.meta.partnerName)?.text || d.partner_text;
        if (prior.takeaways?.length) d.takeaways = prior.takeaways.map(t => t.text);
      }
    }
    skel.sceneVersion = SCENE_VERSION;
  }
  const staleClinical = skel.psychology?.some((c) => /gottman|fbi|levine|attachment pacing/i.test(`${c.concept} ${c.source || ''}`));
  const isFamilyName = FAMILY_STRONG_NAME_RE.test(`${skel.meta?.youName || ''} ${skel.meta?.partnerName || ''}`);
  const isAuto = !skel.meta?.modeOverride || skel.meta.modeOverride === 'auto';
  const hasAiRel = Boolean(skel.meta?.aiExtras?.inferred_relationship?.type);
  const staleVerdict = !skel.verdict?.category || skel.verdict?.version !== VERDICT_VERSION || (isAuto && !hasAiRel && skel.meta?.mode !== skel.verdict?.category) || (isAuto && !hasAiRel && isFamilyName && skel.meta?.mode !== 'family');
  if (skel.insufficientData === undefined || !skel.psychStats || !skel.verdict || staleClinical || staleVerdict) {
    let mode = skel.meta?.mode || 'friends';
    if (isAuto && !hasAiRel) {
      if (rawMessages?.length) mode = detectChatMode(rawMessages, skel.meta.youName, skel.meta.partnerName);
      else if (isFamilyName) mode = 'family';
    }
    const res = buildArchivePsychology(skel.days, rawMessages || [], skel.meta.youName, skel.meta.partnerName, mode, [], skel.meta?.phraseOverrides || {});
    skel.psychStats = res.stats;
    skel.insufficientData = res.insufficientData;
    skel.insufficientReason = res.insufficientReason;
    skel.psychology = res.cards;
    skel.discoveredPatterns = res.discovered;
    skel.verdict = res.verdict;
    if (!hasAiRel) skel.meta.mode = res.mode;
  }
  if (rawMessages.length && skel.chaptersVersion !== CHAPTERS_VERSION) {
    skel.conversationChapters = buildConversationChapters(rawMessages);
    skel.chaptersVersion = CHAPTERS_VERSION;
  }
  return skel;
}

/* ---------- Theme Engine & Popover ---------- */
function renderThemePopover() {
  const mkTile = (t) => `
    <button type="button" class="tp-tile ${state.theme === t.id ? 'active' : ''}" data-th="${t.id}">
      <span class="tp-swatches">${t.swatches.map((c) => `<i style="background:${c}"></i>`).join('')}</span>
      <span class="tp-name">${esc(t.name)}</span>
      <span class="tp-desc">${esc(t.desc)}</span>
    </button>
  `;
  if (tpBaseGrid) tpBaseGrid.innerHTML = BASE_THEME_CATALOG.map(mkTile).join('');
  if (tpVerdictGrid) tpVerdictGrid.innerHTML = VERDICT_THEME_CATALOG.map(mkTile).join('');
  themePopover?.querySelectorAll('[data-th]').forEach((btn) => {
    btn.onclick = () => {
      setTheme(btn.dataset.th);
      themePopover.classList.add('hidden');
      btnThemeDrawer?.setAttribute('aria-expanded', 'false');
    };
  });
}

function setTheme(theme, { persistBase = true } = {}) {
  const legacyMap = { 'verdict-senpai': 'anime', 'verdict-married': 'cafe', 'verdict-chaotic': 'bubblegum', 'verdict-owls': 'cafe', 'verdict-dads': 'cafe', 'verdict-romance': 'anime' };
  const mapped = legacyMap[theme] || theme;
  const normalized = THEME_MAP[mapped] ? mapped : 'bubblegum';
  state.theme = normalized;
  document.documentElement.setAttribute('data-theme', normalized);
  if (persistBase) {
    state.baseTheme = normalized;
    localStorage.setItem('ag_theme_v90', normalized);
  }
  const info = THEME_MAP[normalized] || THEME_MAP.anime;
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', info.meta);
  if (currentThemeDot) currentThemeDot.style.background = info.dot;
  if (currentThemeName) currentThemeName.textContent = info.name;
  renderAmbientStickers(normalized);

  document.querySelectorAll('[data-th]').forEach((b) => b.classList.toggle('active', b.dataset.th === normalized));
  const heroVid = document.getElementById('hero-preview-img');
  if (heroVid) {
    const key = normalized === 'bubblegum' ? 'bubblegum' : normalized === 'cafe' ? 'cafe' : 'anime';
    const wantMp4 = `assets/hero-live-${key}.mp4`;
    const wantPoster = `assets/hero-live-${key}.webp`;
    if (heroVid.tagName === 'VIDEO') {
      if (!heroVid.getAttribute('src')?.endsWith(wantMp4)) {
        heroVid.poster = wantPoster;
        heroVid.src = wantMp4;
        heroVid.load();
        const heroReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        if (!document.hidden && !heroReduced && window.__agHeroVisible !== false) {
          heroVid.play?.().catch(() => {});
        }
      }
    } else if (!heroVid.src.endsWith(wantPoster)) {
      heroVid.src = wantPoster;
    }
  }
  const heroIcon = document.querySelector('#hero-splash .stk-icon');
  if (heroIcon) heroIcon.innerHTML = themeStickerIcon(normalized);
  const sealLbl = document.querySelector('.preview-seal-sticker .seal-txt');
  if (sealLbl) sealLbl.textContent = normalized === 'bubblegum' ? 'BUBBLEGUM' : normalized === 'cafe' ? 'MIDNIGHT VELVET' : 'SAKURA';
  const liveName = document.getElementById('live-theme-label');
  if (liveName) liveName.textContent = info.name;
  if (state.skeleton) {
    const g = document.getElementById('day-line-graph');
    if (g) buildDayLineGraph(g, state.skeleton.days);
  }
}

function cycleSplash(el) {
  state.splashIdx = (state.splashIdx + 1) % SPLASH_FACTS.length;
  const meta = splashMeta(state.splashIdx);
  const dockTxt = document.querySelector('#dock-splash .stk-text');
  if (dockTxt) dockTxt.textContent = meta.text;
  const heroCode = document.querySelector('#hero-splash .stk-code');
  const heroTxt = document.querySelector('#hero-splash .stk-text');
  if (heroCode) heroCode.textContent = meta.code;
  if (heroTxt) heroTxt.textContent = meta.text;
  if (el) {
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
  }
}

function verdictCrestSvg(kind = 'locked') {
  const shapes = {
    locked: `<path d="M32 6L52 24L32 58L12 24L32 6Z" fill="url(#vc-grad)" stroke="rgba(255,255,255,0.75)" stroke-width="1.4"/><path d="M12 24H52M32 6L24 24L32 58L40 24L32 6Z" stroke="rgba(255,255,255,0.42)" stroke-width="1.1" fill="none"/>`,
    owls: `<path d="M40 10a22 22 0 1 0 14 38.8A18 18 0 1 1 40 10Z" fill="url(#vc-grad)" stroke="rgba(255,255,255,0.75)" stroke-width="1.4"/><circle cx="44" cy="20" r="2.2" fill="#fff"/><path d="M50 14l1.2 3.2L54.4 18.4l-3.2 1.2L50 22.8l-1.2-3.2-3.2-1.2 3.2-1.2Z" fill="#fff"/>`,
    romance: `<path d="M32 54C12 40 8 28 8 20.5A12.5 12.5 0 0 1 32 15.2a12.5 12.5 0 0 1 24 5.3C56 28 52 40 32 54Z" fill="url(#vc-grad)" stroke="rgba(255,255,255,0.78)" stroke-width="1.4"/><path d="M18 22a6 6 0 0 1 6-6" stroke="rgba(255,255,255,0.65)" stroke-width="2" stroke-linecap="round" fill="none"/>`,
    chaotic: `<path d="M36 6L12 36h17l-4 22 27-32H34L36 6Z" fill="url(#vc-grad)" stroke="rgba(255,255,255,0.8)" stroke-width="1.4" stroke-linejoin="round"/>`,
    senpai: `<path d="M32 6l6.8 18.2L58 31l-19.2 6.8L32 56l-6.8-18.2L6 31l19.2-6.8L32 6Z" fill="url(#vc-grad)" stroke="rgba(255,255,255,0.82)" stroke-width="1.3"/><circle cx="32" cy="31" r="4.2" fill="#fff"/>`,
    married: `<circle cx="24" cy="33" r="14" fill="none" stroke="url(#vc-grad)" stroke-width="5"/><circle cx="40" cy="33" r="14" fill="none" stroke="rgba(255,255,255,0.9)" stroke-width="3.6"/><circle cx="40" cy="33" r="14" fill="none" stroke="url(#vc-grad)" stroke-width="2.2"/>`,
    vault: `<rect x="16" y="10" width="32" height="44" rx="7" fill="url(#vc-grad)" stroke="rgba(255,255,255,0.78)" stroke-width="1.4"/><path d="M24 23h16M24 31h16M24 39h10" stroke="rgba(255,255,255,0.85)" stroke-width="2.2" stroke-linecap="round"/>`,
    dads: `<path d="M10 38c0-9 10-16 22-16s22 7 22 16" fill="none" stroke="url(#vc-grad)" stroke-width="4.5" stroke-linecap="round"/><path d="M18 38c0-5 6.3-9 14-9s14 4 14 9" fill="none" stroke="rgba(255,255,255,0.75)" stroke-width="2.2" stroke-linecap="round"/><circle cx="32" cy="46" r="3.4" fill="url(#vc-grad)"/>`,
    default: `<path d="M32 7l7.5 15.2L56 24.6 44 36.2 46.8 53 32 45 17.2 53 20 36.2 8 24.6l16.5-2.4L32 7Z" fill="url(#vc-grad)" stroke="rgba(255,255,255,0.78)" stroke-width="1.4" stroke-linejoin="round"/>`,
  };
  const body = shapes[kind] || shapes.default;
  const uid = `vc-${kind}`;
  return `<svg class="verdict-crest-svg" viewBox="0 0 64 64" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="${uid}" x1="10" y1="6" x2="54" y2="58" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#fff8e1"/>
        <stop offset="38%" stop-color="var(--accent-3, #ffd166)"/>
        <stop offset="76%" stop-color="var(--accent, #ff6b2b)"/>
        <stop offset="100%" stop-color="var(--accent-2, #3b82f6)"/>
      </linearGradient>
    </defs>
    ${body.replace(/vc-grad/g, uid)}
  </svg>`;
}

function verdictCrestKind(id = '') {
  if (id === 'night-owls' || id === 'overthinkers' || id === 'owls') return 'owls';
  if (id === 'should-get-married' || id === 'married-already' || id === 'soft-romance' || id === 'romance') return 'romance';
  if (id === 'chaotic-besties' || id === 'chaotic') return 'chaotic';
  if (id === 'senpai-kohai' || id === 'senpai') return 'senpai';
  if (id === 'married-couple' || id === 'old-married' || id === 'married') return 'married';
  if (id === 'solo-vault' || id === 'vault') return 'vault';
  if (id === 'divorced-dads' || id === 'dads') return 'dads';
  if (id === 'locked') return 'locked';
  return 'default';
}

function spawnSparklers(originEl) {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  if (activeSparklerStop) { activeSparklerStop(); activeSparklerStop = null; }

  let canvas = null;
  try {
  canvas = document.createElement('canvas');
  canvas.className = 'sparkler-canvas';
  const W = window.innerWidth;
  const H = window.innerHeight;
  const dpr = Math.min(W < 640 ? 1.5 : 2, window.devicePixelRatio || 1);
  canvas.width = Math.max(1, Math.round(W * dpr));
  canvas.height = Math.max(1, Math.round(H * dpr));
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  document.body.appendChild(canvas);
  ctx.scale(dpr, dpr);

  const rect = originEl?.getBoundingClientRect?.();
  const ox = rect ? rect.left + rect.width / 2 : W / 2;
  const oy = rect ? rect.top + rect.height * 0.38 : H * 0.42;

  const palettes = {
    bubblegum: ['#fffdf4', '#ffe599', '#ff9e44', '#ff5ca8', '#7cc4ff'],
    anime:     ['#fff9fc', '#ffd6ea', '#f472b6', '#fde68a', '#93c5fd'],
    cafe:      ['#fff8eb', '#f6d594', '#e07a5f', '#d4a373', '#a3cbb8'],
  };
  const colors = palettes[state.theme] || palettes.bubblegum;

  const spriteSize = 28;
  const half = spriteSize / 2;
  const sprites = colors.map((col) => {
    const c = document.createElement('canvas');
    c.width = spriteSize;
    c.height = spriteSize;
    const gctx = c.getContext('2d');
    if (!gctx) return null;
    const g = gctx.createRadialGradient(half, half, 0, half, half, half);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.28, col);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    gctx.fillStyle = g;
    gctx.fillRect(0, 0, spriteSize, spriteSize);
    return c;
  });
  if (sprites.every((s) => !s)) { canvas.remove(); return; }

  const count = W < 640 ? 52 : 76;
  const TRAIL_LEN = 4;
  const particles = Array.from({ length: count }, (_, i) => {
    const angle = Math.random() * Math.PI * 2;
    const speed = i < count * 0.35 ? 2.0 + Math.random() * 4.8 : 3.6 + Math.random() * 8.2;
    const tx = new Float32Array(TRAIL_LEN);
    const ty = new Float32Array(TRAIL_LEN);
    const sx = ox + (Math.random() - 0.5) * 14;
    const sy = oy + (Math.random() - 0.5) * 10;
    tx.fill(sx); ty.fill(sy);
    return {
      x: sx, y: sy,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - (1.8 + Math.random() * 2.1),
      life: 1,
      decay: 0.009 + Math.random() * 0.013,
      size: 1.4 + Math.random() * 2.2,
      colorIdx: i % colors.length,
      color: colors[i % colors.length],
      twinkle: Math.random() * Math.PI * 2,
      tx, ty, head: 0,
    };
  });

  let rafId = 0;
  let last = performance.now();
  const started = last;
  let stopped = false;

  const stop = () => {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(rafId);
    canvas.remove();
    if (activeSparklerStop === stop) activeSparklerStop = null;
  };
  activeSparklerStop = stop;

  function frame(now) {
    if (stopped) return;
    const dt = Math.min(2, Math.max(0.4, (now - last) / 16.67));
    last = now;
    const age = now - started;

    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';

    if (age < 220) {
      const k = age / 220;
      const ease = 1 - Math.pow(1 - k, 3);
      ctx.globalAlpha = (1 - ease) * 0.42;
      ctx.strokeStyle = colors[1];
      ctx.lineWidth = (1 - ease) * 6 + 1;
      ctx.beginPath();
      ctx.arc(ox, oy, 26 + ease * 115, 0, Math.PI * 2);
      ctx.stroke();
    }

    let alive = 0;
    for (let i = 0; i < count; i++) {
      const p = particles[i];
      if (p.life <= 0) continue;
      alive += 1;

      const drag = Math.pow(0.952, dt);
      p.tx[p.head] = p.x;
      p.ty[p.head] = p.y;
      p.head = (p.head + 1) % TRAIL_LEN;
      p.vx *= drag;
      p.vy = p.vy * drag + 0.14 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= p.decay * dt;
      p.twinkle += 0.3 * dt;

      const twinkleFade = p.life < 0.38 ? (0.55 + 0.45 * Math.sin(p.twinkle)) : 1;
      const alpha = Math.max(0, p.life * twinkleFade);

      const tailIdx = p.head;
      ctx.beginPath();
      ctx.moveTo(p.tx[tailIdx], p.ty[tailIdx]);
      ctx.lineTo(p.x, p.y);
      ctx.strokeStyle = p.color;
      ctx.globalAlpha = alpha * 0.58;
      ctx.lineWidth = p.size * 0.78;
      ctx.lineCap = 'round';
      ctx.stroke();

      const spr = sprites[p.colorIdx];
      if (spr) {
        const drawR = p.size * 5.2 * (p.life < 0.38 ? 0.8 + 0.35 * Math.sin(p.twinkle) : 1);
        ctx.globalAlpha = alpha;
        ctx.drawImage(spr, p.x - drawR, p.y - drawR, drawR * 2, drawR * 2);
      }
    }

    ctx.globalCompositeOperation = 'source-over';
    if (alive > 0 && age < 3200) {
      rafId = requestAnimationFrame(frame);
    } else {
      stop();
    }
  }
  rafId = requestAnimationFrame(frame);
  } catch {
    try { canvas?.remove?.(); } catch {}
    activeSparklerStop = null;
  }
}

function spawnConfetti() {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const layer = document.createElement('div');
  layer.className = 'confetti-layer';
  const palettes = {
    anime:     ['#ec4899', '#f472b6', '#3b82f6', '#fde047', '#fbcfe8'],
    bubblegum: ['#ff6b2b', '#ff5ca8', '#3b82f6', '#4ade80', '#ffe066'],
    cafe:      ['#e07a5f', '#f2cc8f', '#81b29a', '#f7efe6', '#d4a373'],
  };
  const colors = palettes[state.theme] || palettes.bubblegum;
  const confettiCount = (window.innerWidth || 800) < 640 ? 26 : 42;
  for (let i = 0; i < confettiCount; i++) {
    const p = document.createElement('span');
    p.className = 'confetti-piece';
    p.style.left = `${(Math.random() * 96 + 2).toFixed(1)}vw`;
    p.style.background = colors[i % colors.length];
    p.style.setProperty('--dur', `${(1.6 + Math.random() * 1.1).toFixed(2)}s`);
    p.style.setProperty('--delay', `${(Math.random() * 0.3).toFixed(2)}s`);
    p.style.setProperty('--drift', `${(Math.random() * 200 - 100).toFixed(0)}px`);
    if (i % 3 === 0) p.style.borderRadius = '50%';
    layer.appendChild(p);
  }
  document.body.appendChild(layer);
  setTimeout(() => layer.remove(), 3000);
}

function typingBubbleHtml(label = 'Thinking...') {
  return `<div class="msg-bot msg-typing" role="status" aria-label="${esc(label)}"><span class="typing-dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="typing-lbl">${esc(label)}</span></div>`;
}

function animateStatCounters(root) {
  if (!root || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    root?.querySelectorAll('[data-count-to]').forEach((el) => {
      el.textContent = `${Number(el.dataset.countTo).toLocaleString()}${el.dataset.suffix || ''}`;
    });
    return;
  }
  root.querySelectorAll('[data-count-to]').forEach((el) => {
    const target = Number(el.dataset.countTo) || 0;
    const suffix = el.dataset.suffix || '';
    const start = performance.now();
    const dur = 500;
    const tick = (now) => {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = `${Math.round(target * eased).toLocaleString()}${suffix}`;
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

function jumpToDate(dateStr) {
  cancelVerdictEffects();
  state.tab = 'timeline';
  state.selectedDate = dateStr;
  state.moodFilter = 'all';
  state.search = '';
  const idx = (state.skeleton?.days || []).findIndex((d) => d.date === dateStr);
  if (idx >= state.timelineLimit) state.timelineLimit = idx + 15;
  render();
  setTimeout(() => document.getElementById(`day-${dateStr}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
}

/* ---------- Day Line Graph SVG ---------- */
function buildDayLineGraph(container, allDays) {
  if (!container || !allDays?.length) return;
  const rawDays = state.graphRange === '7' ? allDays.slice(-7)
    : state.graphRange === '14' ? allDays.slice(-14)
    : state.graphRange === '30' ? allDays.slice(-30)
    : allDays;
  // Cap SVG width/node count on long archives (prevents iOS Safari 16,384px tile crash)
  const MAX_GRAPH_POINTS = 180;
  let days = rawDays;
  if (rawDays.length > MAX_GRAPH_POINTS) {
    const keepIdx = new Set([0, rawDays.length - 1]);
    const selPos = rawDays.findIndex((d) => d.date === state.selectedDate);
    if (selPos >= 0) keepIdx.add(selPos);
    const step = (rawDays.length - 1) / (MAX_GRAPH_POINTS - 1);
    for (let k = 1; k < MAX_GRAPH_POINTS - 1; k++) keepIdx.add(Math.round(k * step));
    days = [...keepIdx].sort((a, b) => a - b).map((i) => rawDays[i]);
  }
  const H = 250;
  const PAD_L = 34;
  const PAD_R = 22;
  const PAD_T = 20;
  const PAD_B = 34;
  const PLOT_H = H - PAD_T - PAD_B;
  const dayNum = (d) => Math.floor(new Date(`${d}T00:00:00Z`).getTime() / 86400000);

  const units = [0];
  const gapIdx = [];
  const gapThreshold = rawDays.length > MAX_GRAPH_POINTS
    ? Math.max(2, Math.ceil(((rawDays.length - 1) / (MAX_GRAPH_POINTS - 1)) * 1.5))
    : 1;
  for (let i = 1; i < days.length; i++) {
    const diff = dayNum(days[i].date) - dayNum(days[i - 1].date);
    if (diff > gapThreshold) { units.push(units[i - 1] + 2.0); gapIdx.push(i); }
    else units.push(units[i - 1] + 1);
  }
  const gapSet = new Set(gapIdx);

  const baseStepPx = days.length < 15 ? 58 : 30;
  const maxUnit = Math.max(1, units[units.length - 1]);
  // Stay well under iOS/Chromium 16,384 physical px SVG tile cap even at DPR 3 (<= ~4,800 CSS px plot)
  const STEP_PX = Math.max(18, Math.min(baseStepPx, Math.floor(4800 / maxUnit)));
  const availW = Math.max(240, (container.clientWidth || 720) - PAD_L - PAD_R);
  const stepX = days.length <= 20 ? Math.max(STEP_PX, availW / maxUnit) : STEP_PX;
  const W = Math.max(container.clientWidth || 720, PAD_L + PAD_R + maxUnit * stepX);
  const xAt = (i) => days.length === 1 ? PAD_L + (W - PAD_L - PAD_R) / 2 : PAD_L + units[i] * stepX;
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

  const styles = getComputedStyle(document.documentElement);
  const accent = styles.getPropertyValue('--accent').trim() || '#ff6b9d';
  const accent2 = styles.getPropertyValue('--accent-2').trim() || '#3b82f6';
  const photoRing = styles.getPropertyValue('--photo-ring').trim() || '#c084fc';
  const crosshairColor = styles.getPropertyValue('--crosshair').trim() || 'rgba(148,163,184,0.3)';

  const defs = el('defs', {});
  const lineGrad = el('linearGradient', { id: 'ag-line-grad', x1: '0', y1: '0', x2: '1', y2: '0' }, defs);
  el('stop', { offset: '0%', 'stop-color': accent }, lineGrad);
  el('stop', { offset: '100%', 'stop-color': accent2 }, lineGrad);

  const grad = el('linearGradient', { id: 'ag-area-grad', x1: '0', y1: '0', x2: '1', y2: '1' }, defs);
  el('stop', { offset: '0%', 'stop-color': accent, 'stop-opacity': '0.28' }, grad);
  el('stop', { offset: '55%', 'stop-color': accent2, 'stop-opacity': '0.16' }, grad);
  el('stop', { offset: '100%', 'stop-color': accent2, 'stop-opacity': '0.02' }, grad);

  [0, 5, 10].forEach((v) => {
    const y = yAt(v);
    el('line', { x1: PAD_L, y1: y, x2: W - PAD_R, y2: y, stroke: 'rgba(148,163,184,0.18)', 'stroke-dasharray': '2 4' });
    const t = el('text', { x: PAD_L - 8, y: y + 4, 'text-anchor': 'end', fill: 'var(--dim)', 'font-size': '11', 'font-weight': '600', 'font-family': 'DM Sans, system-ui, sans-serif' });
    t.textContent = v;
  });

  gapIdx.forEach((i) => {
    const gx = (xAt(i - 1) + xAt(i)) / 2;
    el('line', { x1: gx, y1: PAD_T, x2: gx, y2: H - PAD_B, stroke: 'rgba(148,163,184,0.22)', 'stroke-dasharray': '2 4' });
  });

  const baseY = yAt(0);
  let seg = [];
  const flush = () => {
    if (seg.length > 1) {
      const pts = seg.map((idx, k) => `${k === 0 ? 'M' : 'L'}${xAt(idx).toFixed(1)},${yAt(days[idx].score).toFixed(1)}`).join(' ');
      const firstX = xAt(seg[0]).toFixed(1);
      const lastX = xAt(seg[seg.length - 1]).toFixed(1);
      el('path', { d: `${pts} L${lastX},${baseY.toFixed(1)} L${firstX},${baseY.toFixed(1)} Z`, fill: 'url(#ag-area-grad)' });
      el('path', { d: pts, class: 'ag-draw-path', pathLength: '1', fill: 'none', stroke: 'url(#ag-line-grad)', 'stroke-width': '3.2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    }
    seg = [];
  };
  for (let i = 0; i < days.length; i++) {
    if (i > 0 && gapSet.has(i)) {
      flush();
      el('line', {
        x1: xAt(i - 1).toFixed(1), y1: yAt(days[i - 1].score).toFixed(1),
        x2: xAt(i).toFixed(1), y2: yAt(days[i].score).toFixed(1),
        stroke: accent, 'stroke-width': '2', 'stroke-dasharray': '5 4', 'stroke-opacity': '0.68', 'stroke-linecap': 'round',
      });
    }
    seg.push(i);
  }
  flush();

  const tipEl = document.getElementById('graph-tip');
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
      const t = el('text', { x: cx, y: H - 10, 'text-anchor': 'middle', fill: isSel ? accent : 'var(--dim)', 'font-size': '11', 'font-weight': isSel ? '700' : '500', 'font-family': 'DM Sans, system-ui, sans-serif' });
      t.textContent = lbl;
    }
    if ((d.photos || []).length > 0) {
      el('circle', { cx, cy, r: isSel ? 9.5 : 7.8, fill: 'none', stroke: photoRing, 'stroke-width': '1.9', opacity: '0.9' });
    }
    const dot = el('circle', {
      cx, cy, r: isSel ? 6.2 : 4.4,
      fill: isSel ? '#ffffff' : accent,
      stroke: isSel ? accent : 'var(--bg)', 'stroke-width': isSel ? 2.8 : 1.6,
    });
    const hit = el('circle', { cx, cy, r: 18, fill: 'transparent', style: 'cursor:pointer;' });
    hit.onmouseenter = () => {
      dot.setAttribute('r', '7.2');
      crosshair.setAttribute('x1', cx);
      crosshair.setAttribute('x2', cx);
      crosshair.setAttribute('visibility', 'visible');
      if (tipEl) {
        tipEl.textContent = `${d.date} · ${d.score}/10 · ${d.total} msgs`;
        tipEl.classList.remove('hidden');
      }
    };
    hit.onmouseleave = () => {
      dot.setAttribute('r', isSel ? '6.2' : '4.4');
      crosshair.setAttribute('visibility', 'hidden');
      tipEl?.classList.add('hidden');
    };
    hit.onclick = () => jumpToDate(d.date);
  });

  container.innerHTML = '';
  container.appendChild(svg);
  container.scrollLeft = Math.max(0, xAt(selIdx) - container.clientWidth / 2);
}

/* ---------- File Import & Parse Pipeline ---------- */
async function ensureMessagesLoaded() {
  if (state.parsed?.messages?.length) return state.parsed.messages;
  const loader = state.parsed?.ensureAllLoaded || state.savedArchive?.ensureAllLoaded;
  if (typeof loader === 'function') {
    const msgs = await loader();
    if (state.parsed) state.parsed.messages = Array.isArray(msgs) ? msgs : [];
    return Array.isArray(msgs) ? msgs : [];
  }
  return state.parsed?.messages || state.savedArchive?.messages || [];
}

async function handleFiles(fileList) {
  state.uploadError = null;
  try {
    state.parsed?.mediaIndex?.revokeAll?.();
    const files = Array.from(fileList || []);
    if (!files.length) return;
    const kinds = await Promise.all(files.map((f) => sniffFileKind(f)));
    const singleTxt = files.length === 1 && kinds[0] === 'txt' ? files[0] : null;
    if (singleTxt && typeof singleTxt.stream === 'function') {
      await validateUploadFile(singleTxt, { allowLargeTxt: true, kindHint: 'txt' });
      window.__afterglowIntro?.showProcessing?.(0);
      try {
        const parsedWa = await runWorkerParseStream({
          file: singleTxt,
          dateOrder: 'auto',
          onProgress: (p) => {
            if (p?.messagesRead) window.__afterglowIntro?.showProcessing?.(p.messagesRead);
          },
        });
        state.parsed = {
          source: 'whatsapp',
          messages: parsedWa.messages,
          dateAmbiguity: parsedWa.dateAmbiguity,
          rawWaText: null,
          sourceFile: parsedWa.dateAmbiguity.ambiguous ? singleTxt : null,
          mediaIndex: createLazyMediaIndex(),
        };
      } finally {
        window.__afterglowIntro?.hideProcessing?.();
      }
    } else {
      state.parsed = await parseUploadedFiles(files, globalThis.JSZip);
    }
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
    if (!state.parsed.messages.length) throw new Error('No messages were detected in that export. Check that it contains real chat lines.');
    if (state.parsed.dateAmbiguity?.ambiguous) {
      render();
      return;
    }
    state.participants = detectParticipants(state.parsed.messages);
    startSetupWizard();
  } catch (err) {
    state.uploadError = { message: err?.message || 'Could not read that file. Try a WhatsApp .zip/.txt or Instagram/Snapchat/Telegram .json/.zip export.' };
    render();
    document.getElementById('upload-error-banner')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

const SETUP_CHAT_TYPES = [
  { id: 'romantic', mode: 'romantic', emoji: '💌', title: 'Romantic', sub: 'Partner, crush, situationship, ex…', tint: '#ec4899', bg: 'linear-gradient(135deg,#ff74b8,#e11d74)' },
  { id: 'friends-group', mode: 'friends', emoji: '😂', title: 'Friends group', sub: 'Uni crew, trip chat, squad…', tint: '#f59e0b', bg: 'linear-gradient(135deg,#ffd04d,#f59e0b)' },
  { id: 'close-friend', mode: 'friends', emoji: '🫶', title: 'Close friend', sub: 'Best friend, childhood friend, work bestie…', tint: '#10b981', bg: 'linear-gradient(135deg,#5eead4,#10b981)' },
  { id: 'family', mode: 'family', emoji: '🏡', title: 'Family', sub: 'Family group, mum or dad, siblings…', tint: '#f97316', bg: 'linear-gradient(135deg,#fdba74,#ea580c)' },
  { id: 'colleague', mode: 'colleague', emoji: '🤝', title: 'Colleague / batchmate', sub: 'Classmate, coworker, or someone you aren’t super close with yet…', tint: '#0ea5e9', bg: 'linear-gradient(135deg,#7dd3fc,#0284c7)' },
  { id: 'work', mode: 'work', emoji: '📋', title: 'Work / study team', sub: 'Project chat, group work, office channel…', tint: '#3b82f6', bg: 'linear-gradient(135deg,#93c5fd,#2563eb)' },
  { id: 'auto', mode: 'auto', emoji: '✨', title: 'Solo or Auto', sub: 'Notes to self, roommates, or let us detect…', tint: '#8b5cf6', bg: 'linear-gradient(135deg,#c4b5fd,#7c3aed)' },
];

function normalizeRelDetails(val) {
  if (Array.isArray(val)) return [...new Set(val.map((x) => String(x || '').trim().toLowerCase()).filter(Boolean))];
  if (typeof val === 'string' && val.trim()) return [...new Set(val.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean))];
  return [];
}

function toggleRelDetail(val, item) {
  const cur = normalizeRelDetails(val);
  return cur.includes(item) ? cur.filter((x) => x !== item) : [...cur, item];
}

const ROMANTIC_DETAIL_OPTIONS = [
  { id: 'long-distance', label: '🌍 Long-distance' },
  { id: 'online-only', label: '💬 Online-only' },
  { id: 'talking-stage', label: '✨ Talking stage' },
  { id: 'in-person', label: '📍 Meet in person' },
  { id: 'ex', label: '🥀 Ex / past' },
];

const SETUP_FOCUS_OPTIONS = [
  { id: 'all', emoji: '✨', title: 'Full story', sub: 'Balanced highlights, patterns & moments' },
  { id: 'warmth', emoji: '💛', title: 'Warmth & milestones', sub: 'Closest days, affection & turning points' },
  { id: 'banter', emoji: '💬', title: 'Banter & jokes', sub: 'Inside words, laughs & late-night energy' },
  { id: 'patterns', emoji: '🪞', title: 'Honest patterns', sub: 'Reply pace, starters & quiet spells' },
];

const SETUP_LANG_OPTIONS = [
  { id: 'auto', label: 'Auto-match' },
  { id: 'en', label: 'English' },
  { id: 'hinglish', label: 'Hinglish' },
  { id: 'hi', label: 'हिन्दी' },
  { id: 'bn', label: 'বাংলা' },
  { id: 'ta', label: 'தமிழ்' },
  { id: 'te', label: 'తెలుగు' },
  { id: 'mr', label: 'मराठी' },
  { id: 'es', label: 'Español' },
  { id: 'pt', label: 'Português' },
  { id: 'fr', label: 'Français' },
  { id: 'id', label: 'Indonesia' },
  { id: 'de', label: 'Deutsch' },
  { id: 'ar', label: 'العربية' },
];

const SETUP_COIN_COLORS = [
  'linear-gradient(135deg,#ff74b8,#db2777)',
  'linear-gradient(135deg,#fbbf24,#d97706)',
  'linear-gradient(135deg,#60a5fa,#2563eb)',
  'linear-gradient(135deg,#a78bfa,#7c3aed)',
  'linear-gradient(135deg,#34d399,#059669)',
  'linear-gradient(135deg,#fb7185,#e11d48)',
];

function safeAvatarSrc(val) {
  return typeof val === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(val) ? val : '';
}

function getSpeakerAvatar(name) {
  if (!name) return '';
  const skelAv = state.skeleton?.meta?.avatars;
  if (skelAv && skelAv[name]) return safeAvatarSrc(skelAv[name]);
  const wizAv = state.setup?.avatars;
  if (wizAv && wizAv[name]) return safeAvatarSrc(wizAv[name]);
  return '';
}

function avatarDotHtml(name, color, cls = 'ed-swatch') {
  const src = getSpeakerAvatar(name);
  if (src) {
    return `<img class="ag-pfp-dot" src="${src}" alt="" style="--sw-c:${color};border-color:${color}" />`;
  }
  return `<span class="${cls}" style="--sw-c:${color};background:${color}" aria-hidden="true"></span>`;
}

function cropAvatarFile(file) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\/(jpeg|png|webp|gif|heic|heif)$/i.test(file.type || '')) {
      reject(new Error('Pick a PNG, JPG, or WebP image.'));
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const size = 160;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Could not process that image on this browser.');
        const side = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
        const sx = ((img.naturalWidth || img.width) - side) / 2;
        const sy = ((img.naturalHeight || img.height) - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      } catch (err) {
        reject(err);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read that image.')); };
    img.src = url;
  });
}

function startSetupWizard() {
  const msgs = state.parsed?.messages || [];
  let parts = state.participants || [];
  const hasPlaceholder = parts.some((p) => isInstagramPlaceholder(p.name));
  const suggestions = hasPlaceholder && msgs.length ? recoverInstagramNames(msgs).suggestions : [];
  const suggestedFor = (name) => {
    const key = String(name || '').normalize('NFKC').trim().toLocaleLowerCase();
    return suggestions.find((x) => String(x.original || '').normalize('NFKC').trim().toLocaleLowerCase() === key)?.name || name;
  };
  const topParts = parts.slice(0, 6);
  const nameEdits = {};
  topParts.forEach((p) => {
    const s = suggestedFor(p.name);
    nameEdits[p.name] = s;
  });
  state.setup = {
    step: 1,
    dir: 1,
    chatTypeId: '',
    modeOverride: 'auto',
    relationshipDetail: [],
    youOrig: topParts[0]?.name || 'You',
    youConfirmed: false,
    nameEdits,
    avatars: {},
    focus: 'all',
    lang: 'auto',
    burstPlayed: false,
  };
  render();
}

function finishSetupWizard({ skip = false } = {}) {
  const wiz = state.setup;
  const parts = state.participants || [];
  if (!wiz || !state.parsed?.messages?.length) return;
  const rawYou = wiz.youOrig || parts[0]?.name || 'You';
  const rawPartner = parts.find((p) => p.name !== rawYou)?.name || parts[1]?.name || rawYou;
  const nameMap = {};
  if (!skip) {
    for (const [orig, nextVal] of Object.entries(wiz.nameEdits || {})) {
      const cleaned = String(nextVal || '').trim().slice(0, 48);
      if (cleaned && cleaned !== orig) nameMap[orig] = cleaned;
    }
  }
  const avatars = {};
  if (!skip && wiz.avatars) {
    for (const [orig, dataUrl] of Object.entries(wiz.avatars)) {
      const safe = safeAvatarSrc(dataUrl);
      if (safe) avatars[nameMap[orig] || orig] = safe;
    }
  }
  const youName = nameMap[rawYou] || rawYou;
  const partnerName = nameMap[rawPartner] || rawPartner;
  const modeOverride = skip ? 'auto' : (wiz.modeOverride || 'auto');
  const relationshipDetail = (skip || modeOverride !== 'romantic') ? [] : normalizeRelDetails(wiz.relationshipDetail);
  const focus = skip ? 'all' : (wiz.focus || 'all');
  const lang = skip ? 'auto' : (wiz.lang || 'auto');
  const youConfirmed = !skip && Boolean(wiz.youConfirmed);
  state.setup = null;
  finalizeSkeleton(youName, partnerName, { persist: true, modeOverride, relationshipDetail, focus, lang, nameMap, avatars, youConfirmed });
}

async function finalizeSkeleton(youName, partnerName, { persist = true, modeOverride = 'auto', relationshipDetail = [], focus = 'all', lang = 'auto', nameMap = null, avatars = null, youConfirmed = false } = {}) {
  if (nameMap && Object.keys(nameMap).length && state.parsed?.messages?.length) {
    state.parsed.messages = state.parsed.messages.map((m) => (
      m && Object.prototype.hasOwnProperty.call(nameMap, m.sender)
        ? { ...m, sender: nameMap[m.sender] }
        : m
    ));
    state.participants = detectParticipants(state.parsed.messages);
  }
  if (state.parsed?.messages?.length && (isInstagramPlaceholder(youName) || isInstagramPlaceholder(partnerName))) {
    const recovery = recoverInstagramNames(state.parsed.messages);
    if (recovery.suggestions.length) {
      const lookup = (name) => {
        const key = String(name || '').normalize('NFKC').trim().toLocaleLowerCase();
        return recovery.suggestions.find((x) => String(x.original || '').normalize('NFKC').trim().toLocaleLowerCase() === key)?.name || name;
      };
      state.parsed.messages = recovery.messages;
      youName = lookup(youName);
      partnerName = lookup(partnerName);
      state.participants = detectParticipants(state.parsed.messages);
    }
  }
  const resolvedMode = modeOverride || 'auto';
  const rawMsgs = state.parsed?.messages || [];
  const totalCount = rawMsgs.length;
  state.modeOverride = resolvedMode;
  state.partnerFilter = 'all';
  state.timelineLimit = 25;
  state.daysGridLimit = 60;
  state.monthFilter = 'all';
  state.cachedReportKey = '';
  state.cachedEditorial = null;
  state.cachedDeepReport = null;
  state.cachedMirrorReport = null;
  state.mirrorStatus = '';
  state.scanError = null;
  state.parsingBusy = true;

  // Compute lightweight 24h histogram immediately for the live scanner waveform
  const scanHours = Array(24).fill(0);
  for (let i = 0; i < rawMsgs.length; i++) {
    const h = Number.isFinite(rawMsgs[i].hour) ? rawMsgs[i].hour : Number(String(rawMsgs[i].time || '0').split(':')[0]) || 0;
    if (h >= 0 && h < 24) scanHours[h]++;
  }

  state.scanState = {
    stage: 0,
    pct: 12,
    scanned: Math.round(totalCount * 0.14),
    total: totalCount,
    status: 'Parsing message order & participants…',
    hours: scanHours,
    discoveries: [],
  };
  const nextFrame = () => new Promise((r) => setTimeout(r, 40));
  const waitFloor = async (since, minMs) => {
    const rem = minMs - (performance.now() - since);
    if (rem > 0) await new Promise((r) => setTimeout(r, rem));
  };
  const updateScanDom = () => {
    const sc = state.scanState;
    if (!sc) return;
    const bar = appEl.querySelector('.ag-op-bar');
    if (bar) bar.style.transform = `scaleX(${Math.max(0.06, Math.min(1, sc.pct / 100))})`;
    const numEl = appEl.querySelector('.ag-op-count');
    if (numEl) numEl.textContent = `${sc.scanned.toLocaleString()} / ${sc.total.toLocaleString()}`;
    const pctEl = appEl.querySelector('.ag-op-pct');
    if (pctEl) pctEl.textContent = `${Math.round(sc.pct)}%`;
    const subEl = appEl.querySelector('.ed-scan-sub');
    if (subEl) subEl.textContent = sc.status;
    const litCols = Math.round((sc.pct / 100) * 24);
    appEl.querySelectorAll('.ag-op-hcol').forEach((el, idx) => el.classList.toggle('is-lit', idx < litCols));
    appEl.querySelectorAll('.ag-op-stage').forEach((el, idx) => {
      el.classList.toggle('is-done', idx < sc.stage);
      el.classList.toggle('is-active', idx === sc.stage);
    });
    const feed = appEl.querySelector('.ag-op-discoveries');
    if (feed && sc.discoveries.length > feed.children.length) {
      for (let i = feed.children.length; i < sc.discoveries.length; i++) {
        const pill = document.createElement('span');
        pill.className = 'ag-op-pill';
        const dot = document.createElement('span');
        dot.className = 'ag-op-pdot';
        dot.setAttribute('aria-hidden', 'true');
        pill.appendChild(dot);
        pill.appendChild(document.createTextNode(sc.discoveries[i]));
        feed.appendChild(pill);
      }
    }
  };

  const startedAt = performance.now();
  render();
  try {
    // Stage 1: Core timeline & daily scoring inside Web Worker
    state.skeleton = await runWorkerBuild({
      messages: rawMsgs,
      youName,
      partnerName,
      modeOverride: resolvedMode,
      partnerFilter: 'all',
      phraseOverrides: state.phraseOverrides,
    });
    if (state.skeleton?.meta) {
      state.skeleton.meta.reportFocus = focus;
      state.skeleton.meta.reportLang = lang;
      state.skeleton.meta.relationshipDetail = normalizeRelDetails(relationshipDetail);
      state.skeleton.meta.readerPerspectiveConfirmed = Boolean(youConfirmed);
      if (avatars && Object.keys(avatars).length) {
        state.skeleton.meta.avatars = { ...(state.skeleton.meta.avatars || {}), ...avatars };
      }
    }
    const dayCount = state.skeleton?.meta?.dayCount || state.skeleton?.days?.length || 0;
    state.scanState.stage = 1;
    state.scanState.pct = 24;
    state.scanState.scanned = Math.round(totalCount * 0.25);
    state.scanState.status = 'Preparing chat timeline & stats…';
    state.scanState.discoveries.push(`${totalCount.toLocaleString()} msgs · ${dayCount} active days`);
    updateScanDom();
    await nextFrame();

    // Stage 1b: Pre-compute lightweight chart numbers (hourly, streaks, silence) & local fallback cache
    const effectiveMode = resolvedMode !== 'auto' ? resolvedMode : (state.skeleton.meta?.modeOverride || state.skeleton.meta?.mode);
    const edInit = buildEditorialChapters(rawMsgs, state.skeleton.days || [], state.skeleton.meta || {});
    state.cachedEditorial = edInit;
    const peakLabel = `${String(edInit.peakHour || 0).padStart(2, '0')}:00`;
    state.scanState.discoveries.push(`Peak ${peakLabel} · ${edInit.after10Pct}% late-night`);
    if (edInit.longestSilenceDays >= 2) state.scanState.discoveries.push(`Longest gap: ${edInit.longestSilenceDays}d quiet`);
    state.oracleLog = [];
    if (persist) await saveArchive(state.skeleton, rawMsgs, state.parsed.mediaIndex);

    // Stage 2 & 3: Blocking AI-first processing — EVERYTHING is read & written by AI BEFORE opening the report!
    const wantsAi = persist && rawMsgs.length >= 4 && state.engine !== 'local' && Boolean(state.workerUrl || state.geminiKey);
    if (wantsAi) {
      state.scanState.stage = 1;
      state.scanState.pct = 32;
      state.scanState.scanned = Math.round(totalCount * 0.45);
      state.scanState.status = 'Understanding who you are & reading the real vibe…';
      updateScanDom();

      const aiRes = await autoEnrichUploadedArchive(rawMsgs, effectiveMode, (msg, pct) => {
        if (!state.scanState) return;
        state.scanState.status = msg;
        if (typeof pct === 'number') {
          state.scanState.pct = Math.max(state.scanState.pct, Math.min(98, pct));
          state.scanState.scanned = Math.round((state.scanState.pct / 100) * totalCount);
          if (pct >= 88) state.scanState.stage = 3;
          else if (pct >= 52) state.scanState.stage = 2;
          else state.scanState.stage = 1;
        }
        updateScanDom();
      });
      if (aiRes && aiRes.ok === false && !aiRes.cancelled) {
        // Fail-safe: never trap anyone on a dead-end 503 screen — open the full local reading now and allow one-tap AI resume
        if (state.skeleton?.meta) {
          state.skeleton.meta.aiPending = true;
          state.skeleton.meta.aiPendingMsg = aiRes.error || 'Service was temporarily busy — your quick reading is ready now.';
        }
        state.aiBannerDismissed = false;
        state.scanState.discoveries.push('Quick reading ready');
        if (persist) await saveArchive(state.skeleton, rawMsgs, state.parsed.mediaIndex);
      } else if (aiRes?.partial) {
        if (state.skeleton?.meta) {
          state.skeleton.meta.aiPending = true;
          state.skeleton.meta.aiPendingMsg = state.mirrorStatus || 'Some extra sections paused — tap to finish reading.';
        }
        state.aiBannerDismissed = false;
      } else if (state.skeleton?.meta) {
        delete state.skeleton.meta.aiPending;
        delete state.skeleton.meta.aiPendingMsg;
        state.aiBannerDismissed = false;
      }
    }

    // Recompute lightweight chart stats (hourly / lengths / streak) & cache
    const ed = buildEditorialChapters(rawMsgs, state.skeleton.days || [], state.skeleton.meta || {});
    state.cachedEditorial = ed;
    const deep = rawMsgs.length ? buildDeepReport(rawMsgs, state.skeleton.days || [], { ...state.skeleton.meta, mode: state.skeleton.meta?.mode || effectiveMode }) : null;
    state.cachedDeepReport = deep;
    state.cachedReportKey = `${state.skeleton.meta?.startDate}|${state.skeleton.meta?.endDate}|${totalCount}|${state.skeleton.meta?.mode || effectiveMode}|${state.skeleton.meta?.youName || youName}|${state.skeleton.meta?.partnerName || partnerName}`;

    if (state.skeleton.meta?.inferredLabel) state.scanState.discoveries.push(state.skeleton.meta.inferredLabel);
    if (state.skeleton.days?.length) state.scanState.discoveries.push(`${state.skeleton.days.filter((d) => d.aiEnriched).length} days written`);
    state.scanState.stage = 4;
    state.scanState.pct = 100;
    state.scanState.scanned = totalCount;
    state.scanState.status = 'Reading ready.';
    updateScanDom();
    await new Promise((r) => setTimeout(r, 220));
    state.walkthroughStep = 1;
    state.walkthroughBurst = false;
    state.walkthroughExpanded = {};
  } finally {
    state.parsingBusy = false;
    state.scanState = null;
    render();
  }
}

/* ---------- Full Blocking AI Pipeline (processes ALL sections & ALL days) ---------- */
function filterVerifiedDeepItems(deep, rawMsgs) {
  if (!deep || !rawMsgs?.length) return deep;
  const norm = (t) => String(t || '').toLowerCase().replace(/https?:\/\/\S+/g, '').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  const hay = rawMsgs.filter((m) => m && !m.isMediaOnly && m.text).map((m) => norm(m.text)).filter((s) => s.length >= 4);
  const exists = (q) => {
    const nq = norm(q);
    if (nq.length < 4) return false;
    return hay.some((h) => h.includes(nq) || (nq.length >= 16 && nq.includes(h) && h.length >= 10));
  };
  const next = { ...deep };
  if (Array.isArray(deep.big_questions)) {
    next.big_questions = deep.big_questions.map((q) => ({
      ...q,
      evidence: Array.isArray(q.evidence) ? q.evidence.filter((ev) => ev?.text && exists(ev.text)) : [],
    }));
  }
  if (Array.isArray(deep.patterns)) {
    next.patterns = deep.patterns.map((p) => (p?.quote && !exists(p.quote) ? { ...p, quote: '' } : p));
  }
  return next;
}

async function autoEnrichUploadedArchive(rawMsgs, effectiveMode, onScanProgress = null) {
  if (!state.skeleton || !rawMsgs?.length) return { ok: true };
  if (state.engine === 'local' || (!state.workerUrl && !state.geminiKey)) return { ok: false, error: 'Deep reading is turned off in Settings.' };
  const eng = state.engine || 'auto';
  const ac = new AbortController();
  state.mirrorAbort = ac;
  state.mirrorBusy = true;
  state.aiBusy = true;
  state.mirrorStatus = 'Reading your chat…';
  try {
    // Call 1A + 1B (parallel): Story Arc + Brandon Mirror Report + Deep Q1–Q4 + Story Lenses + Verdict + 8–10 Quiz Questions
    const hasAiExtras = Boolean(state.skeleton.meta?.aiExtras?.deep_reading?.big_questions?.length || state.skeleton.meta?.aiExtras?.deep_questions?.length);
    const hasAiMirror = Boolean(state.skeleton.meta?.mirrorAiReport?.source === 'ai');
    if (!hasAiExtras || !hasAiMirror) {
      onScanProgress?.('Writing your Mirror Report, Deep Reading & Quiz…', 38);
      const unified = await generateUnifiedInsightsAI(
        rawMsgs,
        state.skeleton.days || [],
        { ...state.skeleton.meta, mode: effectiveMode },
        {
          engine: eng,
          workerUrl: state.workerUrl,
          geminiKey: state.geminiKey,
          signal: ac.signal,
          onProgress: (msg, pct) => {
            const mapped = 36 + Math.round(((pct || 0) / 100) * 20);
            onScanProgress?.(msg || 'Writing your Mirror Report & Deep Reading…', mapped);
          },
        },
      );
      if (unified && state.skeleton?.meta) {
        // 1) Apply recovered placeholder name if AI found high/medium confidence match
        const rec = unified.recovered_name;
        if (rec?.newName && /^(high|medium)$/i.test(String(rec.confidence || '')) && !isInstagramPlaceholder(rec.newName)) {
          const oldName = rec.oldName || (rec.role === 'you' ? state.skeleton.meta.youName : state.skeleton.meta.partnerName);
          const newName = String(rec.newName).trim();
          if (oldName && isInstagramPlaceholder(oldName) && newName.length >= 2 && newName.length <= 28) {
            if (rec.role === 'you') state.skeleton.meta.youName = newName;
            else state.skeleton.meta.partnerName = newName;
            for (const m of rawMsgs) { if (m && m.sender === oldName) m.sender = newName; }
            for (const d of state.skeleton.days || []) {
              if (typeof d.digest === 'string') d.digest = d.digest.replaceAll(oldName, newName);
              if (typeof d.reading === 'string') d.reading = d.reading.replaceAll(oldName, newName);
              if (typeof d.you_text === 'string') d.you_text = d.you_text.replaceAll(oldName, newName);
              if (typeof d.partner_text === 'string') d.partner_text = d.partner_text.replaceAll(oldName, newName);
            }
            if (Array.isArray(state.skeleton.story?.speakers)) {
              for (const sp of state.skeleton.story.speakers) {
                if (sp.name === oldName) sp.name = newName;
              }
            }
          }
        }
        // 2) Apply inferred real relationship type
        const inf = unified.inferred_relationship;
        if (inf?.type && (!state.skeleton.meta.modeOverride || state.skeleton.meta.modeOverride === 'auto')) {
          const okTypes = new Set(['family', 'friends', 'colleague', 'work', 'romantic', 'solo']);
          if (okTypes.has(inf.type)) state.skeleton.meta.mode = inf.type;
          state.skeleton.meta.inferredLabel = String(inf.label || '').slice(0, 56);
        }
        // 3) Reuse AI story_arc as skeleton.arc so Story tab + Timeline skip any redundant call
        if (unified.story_arc?.summary) {
          state.skeleton.arc = {
            ...(state.skeleton.arc || {}),
            ...unified.story_arc,
            aiGenerated: true,
          };
        }
        // 4) Normalize & quote-verify Brandon-style Mirror Report
        onScanProgress?.('Checking every quote against your chat…', 56);
        if (unified.mirror_report) {
          const rawMr = unified.mirror_report;
          const normalizedReceipts = Array.isArray(rawMr.receipts)
            ? rawMr.receipts.map((r) => ({ ...r, note: r.note || r.label || '' }))
            : [];
          const normalizedTp = rawMr.turning_point || (unified.story_arc?.turning_points?.[0]
            ? {
                label: unified.story_arc.turning_points[0].title || 'Key shift',
                date: unified.story_arc.turning_points[0].date || '',
                note: unified.story_arc.turning_points[0].note || '',
                quote: '',
              }
            : null);
          const unspokenText = Array.isArray(rawMr.unspoken)
            ? rawMr.unspoken.map(String).filter(Boolean)
            : (rawMr.unspoken ? [String(rawMr.unspoken)] : []);
          const mr = {
            ...rawMr,
            receipts: normalizedReceipts,
            turning_point: normalizedTp,
            unspoken: unspokenText,
            mode: state.skeleton.meta.mode || effectiveMode,
            source: 'ai',
            provider: 'Afterglow',
          };
          state.skeleton.meta.mirrorAiReport = verifyMirrorReportQuotes(mr, rawMsgs);
        }
        // 5) Store quote-verified Deep Reading, Story Lenses, Verdict override & 8–10 Quiz Questions
        const deepChecked = filterVerifiedDeepItems(unified.deep_reading || null, rawMsgs);
        const deepQs = deepChecked?.big_questions?.length
          ? deepChecked.big_questions.slice(0, 4)
          : (Array.isArray(unified.deep_questions) ? unified.deep_questions.slice(0, 4) : []);
        const quizQs = Array.isArray(unified.quiz_questions) && unified.quiz_questions.length
          ? unified.quiz_questions.slice(0, 10)
          : (Array.isArray(unified.quiz_moments) ? unified.quiz_moments.slice(0, 10) : []);
        state.skeleton.meta.aiExtras = {
          deep_reading: deepChecked,
          deep_questions: deepQs,
          story_lenses: Array.isArray(unified.story_lenses) ? unified.story_lenses.slice(0, 5) : [],
          verdict_override: unified.verdict_override || null,
          quiz_questions: quizQs,
          quiz_moments: quizQs,
          reflection_prompt: String(unified.reflection_prompt || ''),
          inferred_relationship: inf || null,
          story_arc: unified.story_arc || null,
        };
        state.cachedReportKey = '';
        await saveArchiveSkeleton(state.skeleton);
      }
    }

    // Call 2+: Write warm Offline-App-style daily stories for EVERY day in parallel waves (2x faster, zero quality loss)
    const needsDailyAi = (state.skeleton.days || []).some((d) => !d.aiEnriched);
    let dailyResult = null;
    if (needsDailyAi && !ac.signal.aborted) {
      dailyResult = await generateAfterglowAI(state.skeleton, {
        engine: eng,
        workerUrl: state.workerUrl,
        geminiKey: state.geminiKey,
        signal: ac.signal,
        messages: rawMsgs,
        maxBatches: 0,
        batchSize: 3,
        concurrency: 2,
        maxTotalMs: 55000,
        onProgress: (msg, pct) => {
          const mapped = 56 + Math.round(((pct || 0) / 100) * 42);
          onScanProgress?.(msg || 'Writing day-by-day stories…', mapped);
        },
        onCheckpoint: async (skel) => {
          state.cachedReportKey = '';
          await saveArchiveSkeleton(skel);
        },
      });
    }
    // Note: Report generation now runs on-demand when the user taps "Open Report" and answers the 3-tap setup —
    // saves ~15-25s on every upload and ensures the report respects their chosen perspective/type/tone.
    const enrichedCount = (state.skeleton.days || []).filter((d) => d.aiEnriched).length;
    const isPartial = Boolean(dailyResult?.incomplete);
    if (state.skeleton?.meta) {
      if (isPartial) {
        state.skeleton.meta.aiPending = true;
        state.skeleton.meta.aiPendingMsg = `Saved ${enrichedCount} of ${(state.skeleton.days || []).length} days — paused briefly.`;
      } else {
        delete state.skeleton.meta.aiPending;
        delete state.skeleton.meta.aiPendingMsg;
      }
    }
    state.mirrorStatus = isPartial
      ? `Saved ${enrichedCount} of ${(state.skeleton.days || []).length} days — paused briefly, retry anytime to finish the rest.`
      : 'Reading ready';
    state.cachedReportKey = '';
    await saveArchiveSkeleton(state.skeleton);
    return { ok: true, partial: isPartial };
  } catch (err) {
    if (err?.name === 'AbortError') return { ok: false, cancelled: true, error: 'Reading cancelled.' };
    // Never trap the user on an error screen if core story, mirror, or some daily entries already saved
    const hasSavedAi = Boolean(
      state.skeleton?.meta?.mirrorAiReport?.source === 'ai'
      || state.skeleton?.meta?.aiExtras?.deep_reading?.big_questions?.length
      || (state.skeleton?.days || []).some((d) => d.aiEnriched),
    );
    if (hasSavedAi) {
      state.mirrorStatus = `Saved your core reading — some extra sections paused (${err?.message || 'temporary error'}).`;
      state.cachedReportKey = '';
      await saveArchiveSkeleton(state.skeleton);
      return { ok: true, partial: true };
    }
    state.mirrorStatus = err?.message || 'Reading failed.';
    return { ok: false, error: err?.message || 'Could not finish reading right now.' };
  } finally {
    state.aiBusy = false;
    state.mirrorBusy = false;
    if (state.mirrorAbort === ac) state.mirrorAbort = null;
  }
}

/* ---------- Consent Banner Helper ---------- */
function renderConsentBanner(pInfo, prefix = '') {
  if (!state.pendingAiAction) return '';
  const isPolish = state.pendingAiAction.type === 'polish';
  const scopeText = isPolish
    ? `Compact digests for ${state.skeleton?.days?.length || 0} day(s) (counts, top phrases, short excerpts)`
    : `Your question + up to 5 day summaries + up to 8 matching excerpts`;
  return `
    <div class="consent-banner" role="region" aria-label="External reading confirmation">
      <div>
        <div class="card-title" style="font-size:14px">Send excerpts to ${esc(pInfo.providerName)}?</div>
        <div class="card-sub" style="margin-top:4px;font-size:12.5px"><strong>Destination:</strong> ${esc(pInfo.destination)}<br/><strong>What leaves device:</strong> ${esc(scopeText)}</div>
        <label class="card-sub" style="display:flex;align-items:flex-start;gap:8px;margin-top:8px;font-size:12px;cursor:pointer">
          <input type="checkbox" id="${prefix}chk-consent-age" style="margin-top:2px" />
          <span>I am 18+ (or have parent/guardian consent) and agree to send these excerpts externally (DPDP §9).</span>
        </label>
      </div>
      <div class="row-gap">
        <button type="button" class="btn-primary" id="${prefix}btn-confirm-ai" disabled style="padding:6px 12px;font-size:12px;opacity:.55">Confirm &amp; send</button>
        <button type="button" class="btn-secondary" id="${prefix}btn-local-instead" style="padding:6px 12px;font-size:12px">Keep local instead</button>
        <button type="button" class="btn-ghost" id="${prefix}btn-cancel-consent" style="padding:6px 10px;font-size:12px">Cancel</button>
      </div>
    </div>
  `;
}

/* ---------- Oracle Execution (Shared by Full Oracle & Floating Muse Drawer!) ---------- */
async function executeOracleQuery(q, engineOverride = null) {
  state.pendingAiAction = null;
  const lastBot = [...state.oracleLog].reverse().find((m) => m.role === 'bot');
  const lastDate = lastBot ? (/\[\[(\d{4}-\d{2}-\d{2})\]\]/.exec(lastBot.text)?.[1] || null) : null;
  if (!state.oracleLog.length || state.oracleLog[state.oracleLog.length - 1]?.role !== 'user' || state.oracleLog[state.oracleLog.length - 1]?.text !== q) {
    state.oracleLog.push({ role: 'user', text: q });
  }
  state.oracleAbort = new AbortController();
  state.oracleBusy = true;
  renderMuseDrawer();
  if (state.tab === 'oracle') render();
  try {
    const messages = await ensureMessagesLoaded();
    const reply = await askOracle({
      query: q,
      persona: state.oraclePersona,
      skeleton: state.skeleton,
      messages,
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
    renderMuseDrawer();
    if (state.tab === 'oracle') {
      render();
      const inp = document.getElementById('oracle-input');
      inp?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      inp?.focus();
    }
  }
}

function submitOracle(q) {
  if (!q || state.oracleBusy || !state.skeleton) return;
  const pInfo = providerInfo();
  if (pInfo.external) {
    state.oracleLog.push({ role: 'user', text: q });
    state.pendingAiAction = { type: 'oracle', query: q };
    renderMuseDrawer();
    if (state.tab === 'oracle') render();
    return;
  }
  executeOracleQuery(q);
}

function bindConsentButtons(container, prefix, onPolishConfirm) {
  const ageChk = container?.querySelector(`#${prefix}chk-consent-age`);
  const confirmBtn = container?.querySelector(`#${prefix}btn-confirm-ai`);
  if (ageChk && confirmBtn) {
    ageChk.addEventListener('change', () => {
      confirmBtn.disabled = !ageChk.checked;
      confirmBtn.style.opacity = ageChk.checked ? '' : '.55';
    });
  }
  confirmBtn?.addEventListener('click', () => {
    if (ageChk && !ageChk.checked) return;
    const act = state.pendingAiAction;
    if (!act) return;
    if (act.type === 'polish') onPolishConfirm?.(false);
    else if (act.type === 'oracle') executeOracleQuery(act.query, state.engine);
  });
  container?.querySelector(`#${prefix}btn-local-instead`)?.addEventListener('click', () => {
    const act = state.pendingAiAction;
    if (!act) return;
    if (act.type === 'polish') onPolishConfirm?.(true);
    else if (act.type === 'oracle') executeOracleQuery(act.query, 'local');
  });
  container?.querySelector(`#${prefix}btn-cancel-consent`)?.addEventListener('click', () => {
    state.pendingAiAction = null;
    renderMuseDrawer();
    render();
  });
}

/* ---------- Floating Instagram-Muse Quick-Ask Drawer ---------- */
function renderMuseDrawer() {}

const CHAT_TYPE_CARDS = [
  { id: 'relationship', emoji: '❤️‍🔥', label: 'Your relationship', img: 'assets/chats/relationship.webp', video: 'assets/chats/relationship.mp4?v=183', bg: '#b87d84', fx: ['❤️', '✨', '💕'], alt: 'Couple propped up in bed reacting playfully to a text message' },
  { id: 'friend-group', emoji: '🍻', label: 'The friend group', img: 'assets/chats/friend-group.webp', video: 'assets/chats/friend-group.mp4?v=183', bg: '#d8a944', fx: ['😂', '✨', '🍕'], alt: 'Friends laughing together on a sofa with pizza and a phone' },
  { id: 'mum', emoji: '☕', label: 'You & Mum', img: 'assets/chats/mum.webp', video: 'assets/chats/mum.mp4?v=183', bg: '#e5b39d', fx: ['☕', '🤍', '✨'], alt: 'Mother holding tea laughing with her son over a funny text on the sofa' },
  { id: 'sibling', emoji: '🛋️', label: 'Your sibling', img: 'assets/chats/sibling.webp', video: 'assets/chats/sibling.mp4?v=183', bg: '#b7c0e6', fx: ['⚡', '😂', '✨'], alt: 'Brother and sister laughing playfully on a sofa with snacks and a throw pillow' },
  { id: 'ex', emoji: '🥀', label: 'Your ex', img: 'assets/chats/ex.webp', video: 'assets/chats/ex.mp4?v=183', bg: '#7c8d93', fx: ['🥀', '💭', '🌙'], alt: 'Split memory of a happy couple and someone alone scrolling at night' },
  { id: 'family-group', emoji: '🏡', label: 'The family group', img: 'assets/chats/family-group.webp', video: 'assets/chats/family-group.mp4?v=183', bg: '#8fa284', fx: ['🏡', '💛', '✨'], alt: 'Family gathered around a dinner table laughing at a phone' },
  { id: 'crush', emoji: '👀', label: 'Your crush', img: 'assets/chats/crush.webp', video: 'assets/chats/crush.mp4?v=183', bg: '#f6bfa0', fx: ['✨', '💓', '🌸'], alt: 'Two people at separate café tables blushing over their phones' },
  { id: 'situationship', emoji: '🫠', label: 'The situationship', img: 'assets/chats/situationship.webp', video: 'assets/chats/situationship.mp4?v=183', bg: '#2f3f58', fx: ['❓', '💬', '✨'], alt: 'Two people in separate beds under a giant question mark texting' },
  { id: 'best-friend', emoji: '👯', label: 'Your best friend', img: 'assets/chats/best-friend.webp', video: 'assets/chats/best-friend.mp4?v=183', bg: '#95dfad', fx: ['✨', '🤣', '🎉'], alt: 'Two best friends in pajamas laughing hard under fairy lights' },
  { id: 'long-distance', emoji: '✈️', label: 'Long-distance', img: 'assets/chats/long-distance.webp', video: 'assets/chats/long-distance.mp4?v=183', bg: '#6f91a6', fx: ['✈️', '🌙', '💫'], alt: 'Day and night split bedrooms connected by a paper airplane' },
  { id: 'work-chat', emoji: '💼', label: 'The work chat', img: 'assets/chats/work-chat.webp', video: 'assets/chats/work-chat.mp4?v=183', bg: '#bcc6c9', fx: ['💬', '📌', '⚡'], alt: 'Three coworkers peeking anxiously at a phone across desks' },
];

function renderChatTryCarousel() {
  return `
    <section class="chat-try-section" id="chat-types" aria-label="Not sure which chat to try?">
      <h2 class="sec-h2 chat-try-heading">Not sure which chat to try?</h2>
      <div class="chat-try-stage">
        <div class="chat-try-viewport" id="chat-try-viewport" tabindex="0" role="region" aria-roledescription="carousel" aria-label="Chat type ideas">
          <div class="chat-try-track" id="chat-try-track">
            ${CHAT_TYPE_CARDS.map((c, idx) => `
              <button type="button" class="chat-try-card${c.video ? ' has-video' : ''}" data-chat-type="${c.id}" style="--card-bg:${c.bg};--ct-i:${idx}" aria-label="${esc(c.label)} — upload this chat">
                <span class="ct-frame-wrap">
                  <img class="ct-frame-a" src="${c.img}" alt="${esc(c.alt)}" loading="lazy" decoding="async" draggable="false" />
                  ${c.video ? `<video class="ct-video" data-src="${c.video}" poster="${c.img}" loop muted playsinline preload="none" aria-hidden="true"></video>` : ''}
                </span>
                <span class="chat-try-fx" aria-hidden="true">
                  ${(c.fx || []).map((em, fi) => `<span class="ct-float ct-f${fi}">${em}</span>`).join('')}
                </span>
                <span class="chat-try-sheen" aria-hidden="true"></span>
                <span class="chat-try-pill"><span class="ct-pill-emo" aria-hidden="true">${c.emoji}</span><span>${esc(c.label)}</span></span>
              </button>
            `).join('')}
          </div>
        </div>
        <div class="chat-try-nav">
          <button type="button" class="chat-try-arrow" id="chat-try-prev" aria-label="Previous chat types" disabled>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>
          </button>
          <button type="button" class="chat-try-arrow" id="chat-try-next" aria-label="Next chat types">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>
          </button>
        </div>
      </div>
    </section>
  `;
}

function initChatTryCarousel() {
  const viewport = document.getElementById('chat-try-viewport');
  const track = document.getElementById('chat-try-track');
  const prevBtn = document.getElementById('chat-try-prev');
  const nextBtn = document.getElementById('chat-try-next');
  if (!viewport || !track || !prevBtn || !nextBtn) return;

  const cards = [...track.querySelectorAll('.chat-try-card')];
  let idx = 0;

  const metrics = () => {
    const first = cards[0];
    if (!first) return { step: 0, maxOffset: 0, visible: 1 };
    const gap = parseFloat(getComputedStyle(track).gap) || 22;
    const step = first.getBoundingClientRect().width + gap;
    const maxOffset = Math.max(0, track.scrollWidth - viewport.clientWidth);
    const visible = Math.max(1, Math.floor((viewport.clientWidth + gap) / step));
    return { step, maxOffset, visible };
  };

  let slideTimer = 0;
  const flashSliding = () => {
    viewport.classList.add('is-sliding');
    clearTimeout(slideTimer);
    slideTimer = setTimeout(() => viewport.classList.remove('is-sliding'), 660);
  };

  const apply = (animate = true) => {
    const { step, maxOffset } = metrics();
    const raw = Math.min(maxOffset, Math.max(0, idx * step));
    if (step > 0 && raw >= maxOffset - 2) idx = Math.ceil(maxOffset / step);
    if (animate) flashSliding();
    track.style.transition = animate ? '' : 'none';
    track.style.transform = `translate3d(${-raw}px, 0, 0)`;
    const atStart = raw <= 2;
    const atEnd = raw >= maxOffset - 2;
    prevBtn.disabled = atStart;
    nextBtn.disabled = atEnd;
    viewport.classList.toggle('fade-left', !atStart);
    viewport.classList.toggle('fade-right', !atEnd);
  };

  const move = (dir) => {
    const { step, maxOffset, visible } = metrics();
    if (!step) return;
    const jump = visible >= 2 ? 2 : 1;
    const maxIdx = Math.max(0, Math.ceil(maxOffset / step));
    idx = Math.max(0, Math.min(maxIdx, idx + dir * jump));
    apply(true);
  };

  prevBtn.addEventListener('click', () => move(-1));
  nextBtn.addEventListener('click', () => move(1));
  viewport.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); move(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); move(-1); }
  });

  // Strict hardware-decoder pool for carousel videos (prevents iOS Safari / Android OOM crashes)
  if (window.__agChatTryVidObs) { window.__agChatTryVidObs.disconnect(); window.__agChatTryVidObs = null; }
  if (window.__agHeroVidObs) { window.__agHeroVidObs.disconnect(); window.__agHeroVidObs = null; }
  const cardVideos = [...track.querySelectorAll('.ct-video')];
  if (cardVideos.length) {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const isPhone = window.matchMedia?.('(max-width: 860px), (hover: none) and (pointer: coarse)').matches;
    const maxActive = isPhone ? 2 : 4;
    const activeVids = new Set();
    const visibleVids = new Set();
    const markReady = (v) => v.classList.add('is-ready');
    cardVideos.forEach((v) => {
      v.addEventListener('playing', () => markReady(v));
      v.addEventListener('canplay', () => markReady(v));
    });

    const releaseVideo = (v, immediate = false) => {
      if (v.__agRelTimer) { clearTimeout(v.__agRelTimer); v.__agRelTimer = 0; }
      try { v.pause(); } catch {}
      visibleVids.delete(v);
      activeVids.delete(v);
      if (isPhone && v.hasAttribute('src')) {
        const dropSrc = () => {
          v.__agRelTimer = 0;
          if (visibleVids.has(v)) return;
          v.classList.remove('is-ready');
          v.removeAttribute('src');
          try { v.load(); } catch {}
        };
        if (immediate) dropSrc();
        else v.__agRelTimer = setTimeout(dropSrc, 400);
      }
    };
    const activateVideo = (v) => {
      if (v.__agRelTimer) { clearTimeout(v.__agRelTimer); v.__agRelTimer = 0; }
      if (document.hidden || reduced) return;
      if (!v.isConnected) return;
      visibleVids.add(v);
      if (activeVids.size >= maxActive && !activeVids.has(v)) {
        const offscreen = [...activeVids].find((cand) => cand !== v && !visibleVids.has(cand));
        const victim = offscreen || activeVids.values().next().value;
        if (victim && victim !== v) releaseVideo(victim, true);
      }
      const wantSrc = v.dataset.src;
      if (wantSrc && !v.getAttribute('src')) {
        v.classList.remove('is-ready');
        v.src = wantSrc;
      } else if (v.readyState >= 3) {
        markReady(v);
      }
      activeVids.add(v);
      v.play().catch(() => {});
    };
    window.__agResumeVisibleCarouselVideos = () => {
      if (document.hidden || reduced) return;
      visibleVids.forEach((v) => { if (v.isConnected) activateVideo(v); });
    };

    if (reduced) {
      cardVideos.forEach((v) => { releaseVideo(v, true); });
    } else if (typeof IntersectionObserver === 'function') {
      const vidObs = new IntersectionObserver((entries) => {
        for (const ent of entries) {
          const v = ent.target;
          const card = v.closest('.chat-try-card');
          if (ent.isIntersecting) {
            card?.classList.add('is-ct-active');
            activateVideo(v);
          } else {
            card?.classList.remove('is-ct-active');
            releaseVideo(v, false);
          }
        }
      }, { root: viewport, threshold: 0.25 });
      cardVideos.forEach((v) => vidObs.observe(v));
      window.__agChatTryVidObs = vidObs;
    } else {
      cardVideos.slice(0, maxActive).forEach((v) => {
        v.closest('.chat-try-card')?.classList.add('is-ct-active');
        activateVideo(v);
      });
    }
  }
  const heroVidEl = document.getElementById('hero-preview-img');
  if (heroVidEl?.tagName === 'VIDEO' && typeof IntersectionObserver === 'function') {
    const heroReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (heroReduced) {
      window.__agHeroVisible = false;
      heroVidEl.pause();
    } else {
      const heroObs = new IntersectionObserver((entries) => {
        for (const ent of entries) {
          window.__agHeroVisible = Boolean(ent.isIntersecting);
          if (ent.isIntersecting && !document.hidden) heroVidEl.play?.().catch(() => {});
          else heroVidEl.pause?.();
        }
      }, { threshold: 0.1 });
      heroObs.observe(heroVidEl);
      window.__agHeroVidObs = heroObs;
    }
  }

  // Smooth touch/pointer swipe with drag tracking and click suppression after drag
  let dragX = null;
  let dragStartOffset = 0;
  let dragged = false;
  viewport.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    dragX = e.clientX;
    dragged = false;
    const { step, maxOffset } = metrics();
    dragStartOffset = Math.min(maxOffset, Math.max(0, idx * step));
    track.classList.add('is-dragging');
  });
  viewport.addEventListener('pointermove', (e) => {
    if (dragX === null) return;
    const dx = e.clientX - dragX;
    if (Math.abs(dx) > 6) dragged = true;
    if (!dragged) return;
    const { maxOffset } = metrics();
    const next = Math.max(-42, Math.min(maxOffset + 42, dragStartOffset - dx));
    track.style.transform = `translate3d(${-next}px, 0, 0)`;
  });
  const endDrag = (e) => {
    if (dragX === null) return;
    const dx = e.clientX - dragX;
    dragX = null;
    track.classList.remove('is-dragging');
    if (dragged) {
      if (dx <= -55) move(1);
      else if (dx >= 55) move(-1);
      else apply(true);
      setTimeout(() => { dragged = false; }, 0);
    }
  };
  viewport.addEventListener('pointerup', endDrag);
  viewport.addEventListener('pointercancel', endDrag);

  cards.forEach((card) => {
    card.addEventListener('click', (e) => {
      if (dragged) { e.preventDefault(); return; }
      const dz = document.getElementById('dropzone');
      if (!dz) return;
      dz.scrollIntoView({ behavior: 'smooth', block: 'center' });
      dz.classList.remove('dz-pulse');
      void dz.offsetWidth;
      dz.classList.add('dz-pulse');
      setTimeout(() => dz.focus({ preventScroll: true }), 380);
    });
  });

  if (window.__agChatTryRO) window.__agChatTryRO.disconnect();
  window.__agChatTryRO = new ResizeObserver(() => apply(false));
  window.__agChatTryRO.observe(viewport);
  apply(false);
}

function renderSetupWizard() {
  const wiz = state.setup;
  const msgs = state.parsed?.messages || [];
  const totalMsgs = msgs.length;
  const topParts = (state.participants || []).slice(0, 6);
  const totalTop = Math.max(1, topParts.reduce((s, p) => s + (p.count || 0), 0));
  const step = Math.max(1, Math.min(4, wiz.step || 1));
  const pct = (step / 4) * 100;
  const dirCls = wiz.dir < 0 ? 'ag-wiz-prev' : 'ag-wiz-next';

  const confettiHtml = !wiz.burstPlayed ? Array.from({ length: 18 }, (_, i) => {
    const angle = (i / 18) * Math.PI * 2 + (i % 2 ? 0.16 : -0.11);
    const dist = 148 + (i % 4) * 44;
    const tx = Math.round(Math.cos(angle) * dist);
    const ty = Math.round(Math.sin(angle) * dist * 0.68 - 14);
    const rot = (i * 59) % 360;
    const colors = ['#ff6b9d', '#ff9e7d', '#ffd180', '#93c5fd', '#c4b5fd', '#6ee7b7'];
    const c = colors[i % colors.length];
    const shape = i % 4 === 0 ? 'is-star' : i % 4 === 1 ? 'is-dot' : i % 4 === 2 ? 'is-ribbon' : 'is-bubble';
    return `<i class="${shape}" style="--cx:${tx}px;--cy:${ty}px;--cr:${rot}deg;--cc:${c};--cd:${(1.55 + (i % 3) * 0.22).toFixed(2)}s;--cdel:${(i % 4) * 0.04}s"></i>`;
  }).join('') : '';

  const bubblesHtml = Array.from({ length: 6 }, (_, i) => `
    <span class="ag-wiz-bub" style="--bx:${14 + ((i * 15) % 76)}%;--bs:${9 + (i % 3) * 4}px;--bd:${(5.8 + (i % 3) * 1.1).toFixed(1)}s;--bdelay:${-(i * 0.95).toFixed(2)}s"></span>
  `).join('');

  const waveSvgPath = 'M0,26 C150,2 150,2 300,26 C450,50 450,50 600,26 C750,2 750,2 900,26 C1050,50 1050,50 1200,26 L1200,0 L0,0 Z';
  const waveSvgPathB = 'M0,28 C150,50 150,50 300,28 C450,6 450,6 600,28 C750,50 750,50 900,28 C1050,6 1050,6 1200,28 L1200,0 L0,0 Z';

  let bodyHtml = '';
  if (step === 1) {
    bodyHtml = `
      <h2 class="ag-wiz-title">What kind of chat is this?</h2>
      <p class="ag-wiz-sub">Helps Afterglow tune tone, milestones, and patterns from the very first page.</p>
      <div class="ag-wiz-list">
        ${SETUP_CHAT_TYPES.map((opt, i) => `
          <button type="button" class="ag-wiz-opt ${wiz.chatTypeId === opt.id ? 'is-selected' : ''}" data-wiz-type="${opt.id}" data-wiz-mode="${opt.mode}" style="--oi:${i}">
            <span class="ag-wiz-icon" style="background:${opt.bg}" aria-hidden="true">${opt.emoji}</span>
            <span class="ag-wiz-opt-copy">
              <strong>${esc(opt.title)}</strong>
              <span>${esc(opt.sub)}</span>
            </span>
            <span class="ag-wiz-chev" aria-hidden="true">→</span>
          </button>
        `).join('')}
      </div>
      ${wiz.chatTypeId === 'romantic' ? `
        <div class="ag-wiz-subopts" role="group" aria-label="Optional relationship detail">
          <div class="ag-wiz-subopts-lbl">Quick context <span>(optional — pick any that apply)</span></div>
          <div class="ag-wiz-detail-pills">
            ${ROMANTIC_DETAIL_OPTIONS.map((d) => {
              const on = normalizeRelDetails(wiz.relationshipDetail).includes(d.id);
              return `<button type="button" class="ag-wiz-detail-chip${on ? ' is-selected' : ''}" aria-pressed="${on}" data-wiz-detail="${d.id}">${esc(d.label)}</button>`;
            }).join('')}
          </div>
          <div class="ag-wiz-actions" style="margin-top:14px">
            <button type="button" class="btn-primary ag-wiz-cta" id="ag-wiz-step1-next">Continue →</button>
          </div>
        </div>
      ` : ''}
    `;
  } else if (step === 2) {
    bodyHtml = `
      <div class="ag-wiz-liquid-stage">
        <div class="ag-wiz-liquid ${wiz.burstPlayed ? 'is-settled' : 'is-filling'}" id="ag-wiz-liquid">
          <div class="ag-wiz-fluid-bg" aria-hidden="true"></div>
          <div class="ag-wiz-bubbles" aria-hidden="true">${bubblesHtml}</div>
          <div class="ag-wiz-curtain" aria-hidden="true">
            <div class="ag-wiz-curtain-fill"></div>
            <svg class="ag-wiz-wave-svg ag-wiz-wave-b" viewBox="0 0 1200 56" preserveAspectRatio="none"><path d="${waveSvgPathB}" /></svg>
            <svg class="ag-wiz-wave-svg ag-wiz-wave-a" viewBox="0 0 1200 56" preserveAspectRatio="none"><path d="${waveSvgPath}" /></svg>
          </div>
          <div class="ag-wiz-crest-spin" aria-hidden="true"><span></span></div>
          <div class="ag-wiz-ripples" aria-hidden="true"><i class="r1"></i><i class="r2"></i></div>
          <div class="ag-wiz-sheen" aria-hidden="true"></div>
          <div class="ag-wiz-liquid-copy">
            <span class="ag-wiz-count" id="ag-wiz-count">${wiz.burstPlayed ? totalMsgs.toLocaleString() : '0'}</span>
            <span class="ag-wiz-count-lbl">messages found</span>
            <span class="ag-wiz-count-note">ready to read</span>
          </div>
        </div>
        <div class="ag-wiz-confetti" aria-hidden="true">${confettiHtml}</div>
      </div>
      <h2 class="ag-wiz-title" style="margin-top:22px">This is me — which one is you?</h2>
      <p class="ag-wiz-sub">Tap your name so we write the story from your side.</p>
      <div class="ag-wiz-speakers">
        ${topParts.map((p, i) => {
          const share = Math.round(((p.count || 0) / totalTop) * 100);
          const color = SETUP_COIN_COLORS[i % SETUP_COIN_COLORS.length];
          const isYou = wiz.youConfirmed && wiz.youOrig === p.name;
          const display = wiz.nameEdits[p.name] || p.name;
          return `
            <button type="button" class="ag-wiz-speaker ${isYou ? 'is-you' : ''}" data-wiz-you="${esc(p.name)}" aria-pressed="${isYou ? 'true' : 'false'}" style="--sp-i:${i};--oi:${i}">
              <div class="ag-wiz-sp-top">
                <span class="ag-wiz-sp-name">
                  ${(() => {
                    const av = safeAvatarSrc(wiz.avatars?.[p.name]);
                    return av
                      ? `<img class="ag-pfp-dot" src="${av}" alt="" style="border-color:var(--accent)" />`
                      : `<span class="ag-wiz-sp-dot" style="background:${color}" aria-hidden="true"></span>`;
                  })()}
                  <strong>${esc(display)}</strong>
                  <span class="ag-wiz-you-pill${isYou ? '' : ' is-ghost'}">${isYou ? 'This is me ✓' : 'This is me'}</span>
                </span>
                <span class="ag-wiz-sp-meta">${(p.count || 0).toLocaleString()} msgs · ${share}%</span>
              </div>
              <div class="ag-wiz-sp-track"><i style="width:${Math.max(4, share)}%;background:${color}"></i></div>
            </button>
          `;
        }).join('')}
      </div>
      <div class="ag-wiz-actions">
        <button type="button" class="btn-primary ag-wiz-cta" id="ag-wiz-next" ${topParts.length && !wiz.youConfirmed ? 'disabled' : ''}>Continue →</button>
      </div>
    `;
  } else if (step === 3) {
    bodyHtml = `
      <h2 class="ag-wiz-title">Clean up the names</h2>
      <p class="ag-wiz-sub">Rename anyone or add a photo before we build your story.</p>
      <div class="ag-wiz-names">
        ${topParts.map((p, i) => {
          const val = wiz.nameEdits[p.name] ?? p.name;
          const initial = (Array.from(String(val || p.name || '?').trim())[0] || '?').toUpperCase();
          const color = SETUP_COIN_COLORS[i % SETUP_COIN_COLORS.length];
          const av = safeAvatarSrc(wiz.avatars?.[p.name]);
          const isMe = wiz.youConfirmed && wiz.youOrig === p.name;
          return `
            <div class="ag-wiz-name-row ${isMe ? 'is-you-row' : ''}" data-wiz-row="${esc(p.name)}" style="--oi:${i}">
              <button type="button" class="ag-wiz-coin ${av ? 'has-pfp' : ''}" data-wiz-pfp-btn="${esc(p.name)}" style="background:${color};--oi:${i}" title="Add profile picture" aria-label="Add profile picture for ${esc(val)}">
                ${av ? `<img src="${av}" alt="" />` : `<span>${esc(initial)}</span>`}
                <span class="ag-wiz-coin-cam" aria-hidden="true"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg></span>
              </button>
              <input type="file" class="hidden" accept="image/*" data-wiz-pfp-input="${esc(p.name)}" />
              <div class="ag-wiz-name-field">
                <div class="ag-wiz-name-head">
                  <span class="ag-wiz-name-orig">${isMe ? 'You · ' : ''}Exported as “${esc(p.name)}”</span>
                </div>
                <input type="text" class="ag-wiz-input" maxlength="48" data-wiz-orig="${esc(p.name)}" value="${esc(val)}" placeholder="Display name" aria-label="Display name for ${esc(p.name)}" />
              </div>
            </div>
          `;
        }).join('')}
      </div>
      <div class="ag-wiz-actions">
        <button type="button" class="btn-primary ag-wiz-cta" id="ag-wiz-next">Looks good →</button>
      </div>
    `;
  } else {
    bodyHtml = `
      <h2 class="ag-wiz-title">How should Afterglow read it?</h2>
      <p class="ag-wiz-sub">Pick the lens you care about most — no sign-up, raw file stays on device.</p>
      <div class="ag-wiz-focus-grid">
        ${SETUP_FOCUS_OPTIONS.map((f, i) => `
          <button type="button" class="ag-wiz-focus ${wiz.focus === f.id ? 'is-selected' : ''}" data-wiz-focus="${f.id}" style="--oi:${i}">
            <span class="ag-wiz-focus-emo" aria-hidden="true">${f.emoji}</span>
            <strong>${esc(f.title)}</strong>
            <span>${esc(f.sub)}</span>
          </button>
        `).join('')}
      </div>
      <div class="ag-wiz-lang-row">
        <span class="ag-wiz-lang-lbl">Language vibe</span>
        <div class="ag-wiz-lang-pills">
          ${SETUP_LANG_OPTIONS.map((l) => `
            <button type="button" class="ag-wiz-lang ${wiz.lang === l.id ? 'is-selected' : ''}" data-wiz-lang="${l.id}">${esc(l.label)}</button>
          `).join('')}
        </div>
      </div>
      <div class="ag-wiz-actions">
        <button type="button" class="btn-primary ag-wiz-cta ag-wiz-cta-glow" id="ag-wiz-finish">Reveal our story →</button>
      </div>
    `;
  }

  appEl.innerHTML = `
    <section class="ag-wiz-shell" aria-label="Chat setup">
      <div class="ag-wiz-top">
        <button type="button" class="ag-wiz-back" id="ag-wiz-back" aria-label="${step === 1 ? 'Cancel and choose another file' : 'Previous step'}">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>
        </button>
        <div class="ag-wiz-prog" role="progressbar" aria-valuemin="1" aria-valuemax="4" aria-valuenow="${step}">
          <i style="width:${pct}%"></i>
        </div>
        <span class="ag-wiz-step-lbl">${step} of 4</span>
        <button type="button" class="ag-wiz-skip" id="ag-wiz-skip">Skip</button>
      </div>
      <div class="ag-wiz-card ${dirCls}">
        ${bodyHtml}
      </div>
      <div class="ag-wiz-foot">
        <span>WhatsApp · Instagram · Snapchat · Telegram</span>
      </div>
    </section>
  `;

  document.getElementById('ag-wiz-back')?.addEventListener('click', () => {
    if (wiz.step <= 1) {
      state.parsed = null;
      state.participants = [];
      state.setup = null;
      render();
      return;
    }
    wiz.dir = -1;
    wiz.step -= 1;
    render();
  });
  document.getElementById('ag-wiz-skip')?.addEventListener('click', () => finishSetupWizard({ skip: true }));

  if (step === 1) {
    appEl.querySelectorAll('[data-wiz-type]').forEach((btn) => {
      btn.addEventListener('click', () => {
        wiz.chatTypeId = btn.dataset.wizType;
        wiz.modeOverride = btn.dataset.wizMode;
        if (wiz.chatTypeId === 'romantic') {
          render();
          appEl.querySelector('.ag-wiz-subopts')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          return;
        }
        wiz.relationshipDetail = [];
        btn.classList.add('is-selected');
        setTimeout(() => {
          if (state.setup !== wiz) return;
          wiz.dir = 1;
          wiz.step = 2;
          render();
        }, 150);
      });
    });
    appEl.querySelectorAll('[data-wiz-detail]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = btn.dataset.wizDetail;
        const next = toggleRelDetail(wiz.relationshipDetail, val);
        wiz.relationshipDetail = next;
        appEl.querySelectorAll('[data-wiz-detail]').forEach((el) => {
          const on = next.includes(el.dataset.wizDetail);
          el.classList.toggle('is-selected', on);
          el.setAttribute('aria-pressed', String(on));
        });
      });
    });
    document.getElementById('ag-wiz-step1-next')?.addEventListener('click', () => {
      wiz.dir = 1;
      wiz.step = 2;
      render();
    });
  } else if (step === 2) {
    if (!wiz.burstPlayed) {
      wiz.burstPlayed = true;
      const liquidEl = document.getElementById('ag-wiz-liquid');
      const countEl = document.getElementById('ag-wiz-count');
      const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      const startCount = () => {
        if (!countEl || !document.body.contains(countEl)) return;
        liquidEl?.classList.remove('is-filling');
        liquidEl?.classList.add('is-bursting');
        const start = performance.now();
        const dur = 760;
        const tick = (now) => {
          if (!document.body.contains(countEl)) return;
          const p = Math.min(1, (now - start) / dur);
          const eased = 1 - Math.pow(1 - p, 3);
          countEl.textContent = Math.round(totalMsgs * eased).toLocaleString();
          if (p < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
        setTimeout(() => {
          if (liquidEl && document.body.contains(liquidEl)) {
            liquidEl.classList.remove('is-bursting');
            liquidEl.classList.add('is-settled');
          }
        }, 1150);
      };
      if (reduceMotion || totalMsgs === 0) {
        liquidEl?.classList.remove('is-filling');
        liquidEl?.classList.add('is-settled');
        if (countEl) countEl.textContent = totalMsgs.toLocaleString();
      } else {
        requestAnimationFrame(startCount);
      }
    }
    appEl.querySelectorAll('[data-wiz-you]').forEach((btn) => {
      btn.addEventListener('click', () => {
        wiz.youOrig = btn.dataset.wizYou;
        wiz.youConfirmed = true;
        appEl.querySelectorAll('[data-wiz-you]').forEach((el) => {
          const isYou = el.dataset.wizYou === wiz.youOrig;
          el.classList.toggle('is-you', isYou);
          el.setAttribute('aria-pressed', isYou ? 'true' : 'false');
          const existing = el.querySelector('.ag-wiz-you-pill');
          if (isYou && !existing) {
            el.querySelector('.ag-wiz-sp-name')?.insertAdjacentHTML('beforeend', '<span class="ag-wiz-you-pill">You ✓</span>');
          } else if (!isYou && existing) {
            existing.remove();
          }
        });
        const nextBtn = document.getElementById('ag-wiz-next');
        if (nextBtn) nextBtn.disabled = false;
      });
    });
    document.getElementById('ag-wiz-next')?.addEventListener('click', () => {
      if (topParts.length && !wiz.youConfirmed) return;
      wiz.dir = 1;
      wiz.step = 3;
      render();
    });
  } else if (step === 3) {
    appEl.querySelectorAll('[data-wiz-pfp-btn]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const orig = btn.dataset.wizPfpBtn;
        const inp = [...appEl.querySelectorAll('[data-wiz-pfp-input]')].find((el) => el.dataset.wizPfpInput === orig);
        inp?.click();
      });
    });
    appEl.querySelectorAll('[data-wiz-pfp-input]').forEach((inp) => {
      inp.addEventListener('change', async () => {
        const file = inp.files?.[0];
        if (!file) return;
        const orig = inp.dataset.wizPfpInput;
        try {
          const dataUrl = await cropAvatarFile(file);
          wiz.avatars = { ...(wiz.avatars || {}), [orig]: dataUrl };
          const btn = [...appEl.querySelectorAll('[data-wiz-pfp-btn]')].find((el) => el.dataset.wizPfpBtn === orig);
          if (btn) {
            btn.classList.add('has-pfp', 'is-pop');
            const cam = btn.querySelector('.ag-wiz-coin-cam');
            btn.innerHTML = `<img src="${dataUrl}" alt="" />`;
            if (cam) btn.appendChild(cam);
          }
        } catch (err) {
          alert(err?.message || 'Could not load that image.');
        }
      });
    });
    appEl.querySelectorAll('.ag-wiz-input').forEach((inp) => {
      inp.addEventListener('input', () => {
        const orig = inp.dataset.wizOrig;
        wiz.nameEdits[orig] = inp.value;
        const coin = inp.closest('.ag-wiz-name-row')?.querySelector('.ag-wiz-coin > span:not(.ag-wiz-coin-cam)');
        if (coin) {
          const ch = (Array.from(inp.value.trim() || orig || '?')[0] || '?').toUpperCase();
          if (coin.textContent !== ch) {
            coin.textContent = ch;
            const wrap = coin.closest('.ag-wiz-coin');
            wrap?.classList.remove('is-pop');
            void wrap?.offsetWidth;
            wrap?.classList.add('is-pop');
          }
        }
      });
    });
    document.getElementById('ag-wiz-next')?.addEventListener('click', () => {
      wiz.dir = 1;
      wiz.step = 3 + 1;
      render();
    });
  } else {
    appEl.querySelectorAll('[data-wiz-focus]').forEach((btn) => {
      btn.addEventListener('click', () => {
        wiz.focus = btn.dataset.wizFocus;
        appEl.querySelectorAll('[data-wiz-focus]').forEach((el) => el.classList.toggle('is-selected', el.dataset.wizFocus === wiz.focus));
      });
    });
    appEl.querySelectorAll('[data-wiz-lang]').forEach((btn) => {
      btn.addEventListener('click', () => {
        wiz.lang = btn.dataset.wizLang;
        appEl.querySelectorAll('[data-wiz-lang]').forEach((el) => el.classList.toggle('is-selected', el.dataset.wizLang === wiz.lang));
      });
    });
    document.getElementById('ag-wiz-finish')?.addEventListener('click', () => finishSetupWizard({ skip: false }));
  }
}

/* ---------- LANDING VIEW ---------- */
function renderLanding() {
  shellEl?.classList.remove('has-archive');
  dockNav?.classList.add('hidden');
  mobileDock?.classList.add('hidden');
  archiveStatusBar?.classList.add('hidden');
  btnExport?.classList.add('hidden');
  btnNew?.classList.add('hidden');
  state.museOpen = false;
  renderMuseDrawer();

  // Multi-thread Instagram ZIP picker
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
          <button type="button" class="btn-ghost" id="btn-cancel-zip">Back</button>
        </div>
        ${state.parsed.zipThreads.length > 6 ? `<input class="input" id="inp-thread-search" style="margin-top:12px" placeholder="Filter by person or group..." value="${esc(state.threadSearch)}" />` : ''}
        <div class="thread-list">
          ${threads.map((t) => `
            <button type="button" class="thread-row pick-thread" data-dir="${esc(t.dir)}" ${state.zipThreadBusy ? 'disabled' : ''}>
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
          startSetupWizard();
          return;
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

  // WhatsApp DMY / MDY ambiguity prompt
  if (state.parsed?.dateAmbiguity?.ambiguous && !state.skeleton) {
    const sampleTxt = state.parsed.dateAmbiguity.samples.slice(0, 2).join(', ');
    appEl.innerHTML = `
      <div class="panel">
        <div class="card-title">Confirm this WhatsApp export's date format</div>
        <p class="card-sub" style="margin-top:6px">All dates sampled (${esc(sampleTxt)}) sit at 12 or under, so month and day could be swapped.</p>
        <div class="row-gap" style="margin-top:16px">
          <button type="button" class="btn-primary pick-date-fmt" data-fmt="DMY">DD/MM/YYYY (day first)</button>
          <button type="button" class="btn-secondary pick-date-fmt" data-fmt="MDY">MM/DD/YYYY (month first)</button>
        </div>
      </div>
    `;
    appEl.querySelectorAll('.pick-date-fmt').forEach((btn) => {
      btn.onclick = async () => {
        const fmt = btn.dataset.fmt;
        btn.disabled = true;
        try {
          if (state.parsed.sourceFile && typeof state.parsed.sourceFile.stream === 'function') {
            const reparsed = await runWorkerParseStream({ file: state.parsed.sourceFile, dateOrder: fmt });
            state.parsed.messages = reparsed.messages;
          } else if (state.parsed.zipTxtEntry && typeof state.parsed.zipTxtEntry.internalStream === 'function') {
            const reparsed = await parseWhatsAppStream(zipEntryToStream(state.parsed.zipTxtEntry), fmt);
            state.parsed.messages = reparsed.messages;
          } else if (state.parsed.rawWaText) {
            state.parsed.messages = parseWhatsAppText(state.parsed.rawWaText, fmt);
          }
          state.parsed.sourceFile = null;
          state.parsed.zipTxtEntry = null;
          state.parsed.rawWaText = null;
          state.parsed.dateAmbiguity = { ambiguous: false, inferred: fmt, samples: [] };
          state.participants = detectParticipants(state.parsed.messages);
          startSetupWizard();
          return;
        } catch (err) {
          btn.disabled = false;
          alert(err?.message || 'Could not re-parse that file.');
        }
      };
    });
    return;
  }

function buildLensPreviewRows(msgs = []) {
  const youName = state.skeleton?.meta?.youName || '';
  const valid = [];
  for (const m of msgs) {
    if (!m || m.isMediaOnly || !m.text) continue;
    const clean = String(m.text).replace(/\s+/g, ' ').trim();
    if (clean.length < 3 || /^liked a message$/i.test(clean)) continue;
    valid.push({ m, clean });
  }
  const target = 64;
  const sampled = valid.length <= target
    ? valid
    : Array.from({ length: target }, (_, i) => valid[Math.round((i * (valid.length - 1)) / (target - 1))]);
  const previews = sampled.map(({ m, clean }, idx) => {
    const side = youName ? (m.sender === youName ? 'b' : 'a') : (idx % 2 === 0 ? 'a' : 'b');
    return {
      sender: m.sender || 'Speaker',
      time: m.time || '',
      text: clean.length > 74 ? `${clean.slice(0, 71)}…` : clean,
      side,
    };
  });
  const fallback = [
    { sender: 'Afterglow', time: '00:01', text: 'Scanning timestamps and message order…', side: 'a' },
    { sender: 'You', time: '00:02', text: 'Mapping silences, replies, and who starts', side: 'b' },
    { sender: 'Afterglow', time: '00:03', text: 'Checking late-night shifts and bursts', side: 'a' },
    { sender: 'You', time: '00:04', text: 'Catching inside words and rituals…', side: 'b' },
    { sender: 'Afterglow', time: '00:05', text: 'Raw file stays on your device.', side: 'a' },
    { sender: 'You', time: '00:06', text: 'Building your deep story report…', side: 'b' },
  ];
  const base = previews.length >= 4 ? previews : fallback;
  return [...base, ...base];
}

function renderAgLensScanner({ titleHtml, sub, badgeText = '', badgeTone = 'mid', msgs = [], pct = null, compact = false, footLeft = 'Afterglow', footRight = 'Reading timeline', showStages = false, showCancel = false, scanState = null }) {
  const loopRows = buildLensPreviewRows(msgs);
  const feedDurSec = Math.max(38, (loopRows.length / 2) * 1.15).toFixed(1);
  const feedHtml = loopRows.map((row) => `
    <div class="ag-lbub ag-lside-${row.side}">
      <span class="ag-lwho">${esc(row.sender)}</span>
      <span class="ag-ltxt">${esc(row.text)}</span>
      ${row.time ? `<span class="ag-ltime">${esc(row.time)}</span>` : ''}
    </div>
  `).join('');
  const livePct = scanState ? scanState.pct : (Number.isFinite(pct) && pct > 0 ? pct : 0);
  const barStyle = livePct > 0 ? `transform:scaleX(${Math.max(0.06, Math.min(1, livePct / 100))});` : '';
  const hours = scanState?.hours || null;
  const maxHr = hours ? Math.max(1, ...hours) : 1;
  const litCols = hours ? Math.round((livePct / 100) * 24) : 0;
  const stages = [
    'Index timeline & speakers',
    'Map silences, replies & streaks',
    'Detect rituals, shifts & patterns',
    'Assemble deep story report',
  ];
  return `
    <section class="ag-lens-card ag-op-card${compact ? ' is-compact' : ''}" role="status" aria-live="polite">
      <div class="ed-scan-head">
        <span class="ag-lens-head-badge" aria-hidden="true">
          <span class="ag-badge-sheen" aria-hidden="true"></span>
          <svg viewBox="0 0 32 32" fill="none">
            <path class="ag-ecg-base" d="M3.5 17.5H8.2L11.2 11.2L14.4 23.2L18.4 8.8L22 20.8L24.5 17.5H28.5" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
            <path class="ag-ecg-live" d="M3.5 17.5H8.2L11.2 11.2L14.4 23.2L18.4 8.8L22 20.8L24.5 17.5H28.5" stroke="#FFFFFF" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round" />
            <circle class="ag-ecg-dot" cx="18.4" cy="8.8" r="2.2" fill="#FFFFFF" />
          </svg>
        </span>
        <div style="min-width:0;flex:1">
          <div class="ed-scan-title">${titleHtml}</div>
          <div class="ed-scan-sub">${esc(sub)}</div>
        </div>
        ${badgeText ? `<span class="ed-signal-pill ed-sig-${badgeTone}"><span class="ed-sig-dot" aria-hidden="true"></span>${esc(badgeText)}</span>` : ''}
        ${showCancel ? `<button type="button" class="btn-secondary" id="btn-cancel-ai" style="padding:6px 13px;font-size:12px">Cancel</button>` : ''}
      </div>

      <div class="ag-lens-viewport ag-op-viewport" style="--feed-dur:${feedDurSec}s" aria-hidden="true">
        <div class="ag-op-ruler ag-op-ruler-l"></div>
        <div class="ag-op-ruler ag-op-ruler-r"></div>
        <div class="ag-lens-feed ag-lens-feed-base">${feedHtml}</div>
        <div class="ag-lens-lit-clip">
          <div class="ag-op-lit-counter">
            <div class="ag-lens-feed ag-lens-feed-lit">${feedHtml}</div>
          </div>
        </div>
        <div class="ag-lens-beam ag-op-beam">
          <span class="ag-op-glass-band"></span>
          <span class="ag-lens-line ag-op-laser"></span>
          <span class="ag-lens-rider ag-op-rider">
            <span class="ag-orb-ripple"></span>
            <span class="ag-orb-ripple ag-orb-ripple-2"></span>
            <svg class="ag-orb-arcs" viewBox="0 0 88 88" fill="none">
              <circle class="ag-arc-outer" cx="44" cy="44" r="39" stroke="var(--accent)" stroke-width="2" stroke-linecap="round" stroke-dasharray="68 54 32 91" />
              <circle class="ag-arc-inner" cx="44" cy="44" r="32" stroke="var(--accent-2, var(--accent))" stroke-width="1.6" stroke-linecap="round" stroke-dasharray="46 56 26 73" />
            </svg>
            <span class="ag-rider-logo ag-op-core">
              <span class="ag-core-sheen"></span>
              <svg viewBox="0 0 32 32" fill="none">
                <path class="ag-ecg-base" d="M3.5 17.5H8.2L11.2 11.2L14.4 23.2L18.4 8.8L22 20.8L24.5 17.5H28.5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
                <path class="ag-ecg-live" d="M3.5 17.5H8.2L11.2 11.2L14.4 23.2L18.4 8.8L22 20.8L24.5 17.5H28.5" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
                <circle class="ag-ecg-dot" cx="18.4" cy="8.8" r="2.4" fill="#FFFFFF" />
              </svg>
            </span>
          </span>
        </div>
      </div>

      ${hours ? `
        <div class="ag-op-telemetry">
          <div class="ag-op-wave" aria-hidden="true">
            ${hours.map((cnt, h) => `<i class="ag-op-hcol${h < litCols ? ' is-lit' : ''}" style="--hh:${cnt ? Math.max(18, Math.round((cnt / maxHr) * 100)) : 12}%"></i>`).join('')}
          </div>
          <div class="ag-op-readout">
            <span class="ag-op-count">${(scanState.scanned || 0).toLocaleString()} / ${(scanState.total || 0).toLocaleString()}</span>
            <strong class="ag-op-pct">${Math.round(livePct)}%</strong>
          </div>
        </div>
      ` : ''}

      <div class="ed-scan-progress"><i class="ed-scan-bar ag-op-bar" style="${barStyle}${scanState ? 'animation:none;' : ''}"></i></div>

      ${showStages ? `
        <ol class="ag-op-stages" aria-label="Analysis stages">
          ${stages.map((lbl, idx) => {
            const stg = scanState?.stage ?? 0;
            return `<li class="ag-op-stage${idx < stg ? ' is-done' : ''}${idx === stg ? ' is-active' : ''}"><span class="ag-op-sdot" aria-hidden="true"></span><span>${lbl}</span></li>`;
          }).join('')}
        </ol>
        <div class="ag-op-discoveries" aria-live="polite">
          ${(scanState?.discoveries || []).map((d) => `<span class="ag-op-pill"><span class="ag-op-pdot" aria-hidden="true"></span>${esc(d)}</span>`).join('')}
        </div>
      ` : ''}

      <div class="ed-scan-foot">
        <span>${esc(footLeft)}</span>
        <span>${esc(footRight)}</span>
      </div>
    </section>
  `;
}

  // Pre-processing guided setup wizard & blocking AI scanner
  if (state.parsed && (!state.skeleton || state.parsingBusy || state.scanError)) {
    if (state.scanError && !state.parsingBusy) {
      appEl.innerHTML = `
        <section class="ed-block" style="max-width:600px;margin:64px auto;text-align:center;padding:36px 28px">
          <div class="ed-kicker">Temporarily Unavailable</div>
          <h2 class="dp-headline" style="margin:10px 0 12px">Could not finish the reading</h2>
          <p class="card-sub" style="margin:0 auto 22px;max-width:460px">${esc(state.scanError.message || 'The service is busy or temporarily unreachable.')}</p>
          <div class="row-gap" style="justify-content:center;flex-wrap:wrap">
            <button type="button" class="btn-primary" id="btn-retry-ai-scan">Try again</button>
            <button type="button" class="btn-secondary" id="btn-skip-ai-scan">Open quick preview</button>
          </div>
        </section>
      `;
      document.getElementById('btn-retry-ai-scan')?.addEventListener('click', () => {
        const err = state.scanError;
        state.scanError = null;
        if (err) finalizeSkeleton(err.youName, err.partnerName, { persist: true, modeOverride: err.effectiveMode });
      });
      document.getElementById('btn-skip-ai-scan')?.addEventListener('click', () => {
        state.scanError = null;
        render();
      });
      return;
    }
    if (state.parsingBusy) {
      const msgs = state.parsed.messages || [];
      const msgTotal = msgs.length;
      const daySetSize = new Set(msgs.map((m) => m.date).filter(Boolean)).size;
      const sigTone = msgTotal >= 800 && daySetSize >= 14 ? 'high' : msgTotal >= 120 && daySetSize >= 4 ? 'mid' : 'low';
      const sigText = sigTone === 'high' ? 'Full chat' : sigTone === 'mid' ? 'Solid chat' : 'Short chat';
      const existingCard = appEl.querySelector(':scope > .ag-lens-card.ag-op-card');
      if (existingCard) {
        const sc = state.scanState;
        const subEl = existingCard.querySelector('.ed-scan-sub');
        if (subEl) subEl.textContent = sc?.status || 'Writing your full story, Mirror Report, Deep Reading & Quiz…';
        if (sc) {
          const bar = existingCard.querySelector('.ag-op-bar');
          if (bar) bar.style.transform = `scaleX(${Math.max(0.06, Math.min(1, sc.pct / 100))})`;
          const numEl = existingCard.querySelector('.ag-op-count');
          if (numEl) numEl.textContent = `${(sc.scanned || 0).toLocaleString()} / ${(sc.total || 0).toLocaleString()}`;
          const pctEl = existingCard.querySelector('.ag-op-pct');
          if (pctEl) pctEl.textContent = `${Math.round(sc.pct)}%`;
          const litCols = Math.round((sc.pct / 100) * 24);
          existingCard.querySelectorAll('.ag-op-hcol').forEach((el, idx) => el.classList.toggle('is-lit', idx < litCols));
          existingCard.querySelectorAll('.ag-op-stage').forEach((el, idx) => {
            el.classList.toggle('is-done', idx < sc.stage);
            el.classList.toggle('is-active', idx === sc.stage);
          });
          const feed = existingCard.querySelector('.ag-op-discoveries');
          if (feed && sc.discoveries?.length > feed.children.length) {
            for (let i = feed.children.length; i < sc.discoveries.length; i++) {
              const pill = document.createElement('span');
              pill.className = 'ag-op-pill';
              const dot = document.createElement('span');
              dot.className = 'ag-op-pdot';
              dot.setAttribute('aria-hidden', 'true');
              pill.appendChild(dot);
              pill.appendChild(document.createTextNode(sc.discoveries[i]));
              feed.appendChild(pill);
            }
          }
        }
        return;
      }
      appEl.innerHTML = renderAgLensScanner({
        titleHtml: `Reading <span class="ed-mark">${msgTotal.toLocaleString()}</span> messages`,
        sub: state.scanState?.status || 'Writing your full story, Mirror Report, Deep Reading & Quiz…',
        badgeText: sigText,
        badgeTone: sigTone,
        msgs,
        showStages: true,
        scanState: state.scanState,
      });
      return;
    }
    if (!state.setup) { startSetupWizard(); return; }
    renderSetupWizard();
    return;
  }

  const heroThemeKey = state.theme === 'bubblegum' ? 'bubblegum' : state.theme === 'cafe' ? 'cafe' : 'anime';
  const previewVideoSrc = `assets/hero-live-${heroThemeKey}.mp4`;
  const previewPosterSrc = `assets/hero-live-${heroThemeKey}.webp`;
  const curSplash = splashMeta(state.splashIdx);
  const sealText = state.theme === 'bubblegum' ? 'BUBBLEGUM' : state.theme === 'cafe' ? 'MIDNIGHT VELVET' : 'SAKURA';
  const activeGuide = EXPORT_GUIDES[state.guidePlatform] || EXPORT_GUIDES.whatsapp;
  const pnMaskWords = (text, startDelay = 0.1, step = 0.055) => {
    const words = String(text).split(/\s+/).filter(Boolean);
    return words.map((w, idx) => `<span class="pn-word-mask"><span class="pn-word" style="--pn-d:${(startDelay + idx * step).toFixed(3)}s">${esc(w)}</span></span>`).join(' ');
  };
  const shouldBootLanding = !window.__agLandingBooted;
  if (document.documentElement.dataset.boot === 'ready' || document.documentElement.dataset.boot === 'done' || !document.documentElement.dataset.boot) {
    window.__agLandingBooted = true;
  }
  const bootCls = shouldBootLanding ? ' pn-boot' : '';
  const pnRise = (delay, y = '18px', dur = '0.9s', scale = '1') =>
    shouldBootLanding ? ` data-pn-rise="load" style="--pn-d:${delay}s;--pn-y:${y};--pn-dur:${dur};--pn-s:${scale}"` : '';
  appEl.innerHTML = `
    <div class="landing-grid${bootCls}">
      ${renderFrontPageFunStickers()}
      <section class="hero">
        <div class="hero-title-wrap">
          <button type="button" class="splash-tag" id="hero-splash" title="Click for another fact"${pnRise(0, '12px', '0.8s')}>
            <span class="stk-sheen" aria-hidden="true"></span>
            <span class="stk-icon" aria-hidden="true">${themeStickerIcon(state.theme)}</span>
            <span class="stk-body">
              <span class="stk-code">${esc(curSplash.code)}</span>
              <span class="stk-text">${esc(curSplash.text)}</span>
            </span>
          </button>
          <h1 class="hero-h1">${pnMaskWords('Read your conversation,', 0.10, 0.055)} <span class="hl">${pnMaskWords('clearly and privately', 0.265, 0.055)}</span></h1>
        </div>
        <p class="hero-copy"${pnRise(0.46, '18px', '0.9s')}>Drop a WhatsApp, Instagram, Snapchat, or Telegram export to see real patterns across every day, search specific moments, and revisit exact quotes.</p>

        <div class="dropzone" id="dropzone" tabindex="0"${pnRise(0.58, '22px', '0.9s', '0.985')}>
          <div class="dropzone-top">
            <div class="drop-icon">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
            </div>
            <div>
              <div class="dropzone-title">Drop your chat export</div>
              <p class="dropzone-sub">Upload a WhatsApp, Instagram, Snapchat, or Telegram file</p>
            </div>
          </div>
          <div class="hero-actions">
            <button type="button" class="btn-primary" id="btn-choose">Choose file</button>
            <button type="button" class="btn-secondary" id="btn-sample">Try sample chat</button>
            ${state.savedArchive?.skeleton ? `<button type="button" class="btn-ghost" id="btn-resume">Resume ${esc(state.savedArchive.skeleton.meta.youName)} &amp; ${esc(state.savedArchive.skeleton.meta.partnerName)} (${state.savedArchive.skeleton.meta.dayCount}d)</button>` : ''}
          </div>
          <input type="file" id="file-input" class="hidden" multiple accept=".zip,.txt,.text,.log,.md,.json,.html,.htm,.xml,.csv,application/zip,application/x-zip,application/x-zip-compressed,application/octet-stream,text/plain,application/json,text/html,text/xml,application/xml" />
          ${state.uploadError ? `<div class="upload-error-banner" id="upload-error-banner" role="alert">
            <div class="upload-error-body">
              <strong class="upload-error-title">Couldn’t open that file</strong>
              <p class="upload-error-msg">${esc(state.uploadError.message)}</p>
              <div class="upload-error-actions">
                <button type="button" class="upload-error-link" id="btn-upload-err-guide">How to export</button>
                <button type="button" class="upload-error-dismiss" id="btn-upload-err-dismiss">Dismiss</button>
              </div>
            </div>
          </div>` : ''}
        </div>

        <div class="url-row"${pnRise(0.68, '16px', '0.85s')}>
          <form class="url-form" id="url-form">
            <input type="text" class="input" id="inp-chat-url" placeholder="Paste a public raw link (.txt, .json, or .zip)" />
            <button type="submit" class="btn-secondary" style="white-space:nowrap" ${state.urlBusy ? 'disabled' : ''}>${state.urlBusy ? 'Loading...' : 'Load link'}</button>
          </form>
          <div class="url-hint">Optional: paste a direct link if your chat file is hosted online.</div>
        </div>
      </section>

      <div class="preview-col">
        <aside class="preview-card" aria-label="Live preview showcase"${pnRise(0.54, '32px', '1.05s', '0.97')}>
          <span class="preview-seal-sticker" aria-hidden="true">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.4 7.4H22l-6 4.4 2.3 7.2L12 16.5 5.7 21l2.3-7.2-6-4.4h7.6L12 2z"/></svg>
            <span class="seal-txt">${esc(sealText)}</span>
          </span>
          <div class="preview-visual-wrap">
            <video class="hero-visual" id="hero-preview-img" src="${previewVideoSrc}" poster="${previewPosterSrc}" autoplay loop muted playsinline preload="auto" aria-label="Afterglow live theme preview"></video>
          </div>
          <div class="preview-head">
            <div>
              <div class="mono">2026-08-10 · 412 msgs · peak 23:00</div>
              <div class="card-title" style="margin-top:2px">Late-night catch-up</div>
            </div>
            <div style="display:flex;align-items:center;gap:8px">${liquidHeartHtml('hero-preview', false)}${scoreRingHtml(8.8)}</div>
          </div>
          <div class="bubble-pair">
            <div class="bubble partner">cant sleep, still laughing about today</div>
            <div class="bubble you">same tbh, promise we plan round 2 this weekend</div>
          </div>
        </aside>

        <div class="quick-export-bar" aria-label="Chat export guides"${pnRise(0.76, '18px', '0.85s')}>
          <div class="qeb-label">
            <strong>Not sure how to export?</strong>
            <button type="button" class="ag-tut-inline-link" id="btn-open-wa-tutorial">Interactive guide ▶</button>
          </div>
          <div class="qeb-pills">
            ${Object.entries(EXPORT_GUIDES).map(([id, g]) => `
              <button type="button" class="qeb-pill" data-jump-guide="${id}">
                <span class="qeb-dot" style="background:${g.bg}" aria-hidden="true">${g.logo}</span>
                <span>${esc(g.name)}</span>
              </button>
            `).join('')}
          </div>
        </div>
      </div>
    </div>

    ${renderPrivacyTrustBanner()}

    ${renderChatTryCarousel()}

    <section class="feature-bento" aria-label="Key features">
      <div class="feat-tile">
        <span class="feat-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg></span>
        <strong>Every platform</strong>WhatsApp, Instagram, Snapchat, and Telegram exports — all in one place.
      </div>
      <div class="feat-tile">
        <span class="feat-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/></svg></span>
        <strong>5 ways to explore</strong>Story, Timeline, Calendar, What are we? &amp; Report.
      </div>
      <div class="feat-tile">
        <span class="feat-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 3v9l6 3"/></svg></span>
        <strong>What are we?</strong>A fun reveal backed by real quotes from your own chat.
      </div>
      <div class="feat-tile">
        <span class="feat-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg></span>
        <strong>Full report chapters</strong>Read the whole story from first message to the last line.
      </div>
    </section>

    <div class="landing-more">
      <section class="how-section" id="how-it-works" aria-label="How Afterglow works">
        <div class="landing-sec-head">
          <span class="sec-kicker">How it works</span>
          <h2 class="sec-h2">Your story, laid out clearly</h2>
          <p class="sec-sub">No passwords or logins needed. Just drop your exported chat file and dive straight in.</p>
        </div>
        <div class="how-grid">
          <article class="how-card">
            <span class="how-step-num">01</span>
            <h3>Save your chat file</h3>
            <p>Download a copy straight from WhatsApp, Instagram, Snapchat, or Telegram. We never ask for your password.</p>
          </article>
          <article class="how-card">
            <span class="how-step-num">02</span>
            <h3>Open it instantly</h3>
            <p>Dates, messages, inside jokes, and exact quotes come together cleanly in one place.</p>
          </article>
          <article class="how-card">
            <span class="how-step-num">03</span>
            <h3>Explore every angle</h3>
            <p>Timeline, search, mood grid, Verdict, Quiz, and full chapters — all in one smooth flow.</p>
          </article>
        </div>
        <div class="trust-strip" role="list" aria-label="Privacy guarantees">
          <span class="trust-item" role="listitem"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>No sign-up needed</span>
          <span class="trust-item" role="listitem"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>Raw file stays on device</span>
          <span class="trust-item" role="listitem"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>Optional offline mode</span>
          <span class="trust-item" role="listitem"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>Delete anytime in one click</span>
        </div>
      </section>

      <section class="export-guide-section" id="export-guide" aria-label="How to export your chat">
        <div class="landing-sec-head">
          <span class="sec-kicker">Easy guide</span>
          <h2 class="sec-h2">Don’t know how to export?</h2>
          <p class="sec-sub">Pick your app below — WhatsApp has a live step-by-step phone walkthrough.</p>
        </div>

        <div class="platform-tabs" role="tablist" aria-label="Chat platforms">
          ${Object.entries(EXPORT_GUIDES).map(([id, g]) => `
            <button type="button" role="tab" aria-selected="${state.guidePlatform === id ? 'true' : 'false'}" class="plat-btn ${state.guidePlatform === id ? 'active' : ''}" data-guide="${id}" style="--plat-color:${g.color}">
              <span class="plat-logo" style="background:${g.bg}" aria-hidden="true">${g.logo}</span>
              <span class="plat-meta">
                <span class="plat-name">${esc(g.name)}</span>
                <span class="plat-fmt">${esc(g.fmt)}</span>
              </span>
            </button>
          `).join('')}
        </div>

        <div class="guide-panel" role="tabpanel" id="guide-panel">
          ${state.guidePlatform === 'whatsapp' ? `
            <div class="ag-tut-launch-card">
              <div class="ag-tut-launch-left">
                <span class="ag-tut-kicker">Interactive walkthrough · 9 quick taps</span>
                <h3 class="ag-tut-launch-title">Watch every tap before you export</h3>
                <p class="ag-tut-launch-sub">Follow a live animated phone mockup from opening WhatsApp to uploading your ZIP right into Afterglow. Pick your chat type to start:</p>
                <div class="ag-tut-launch-btns">
                  <button type="button" class="ag-tut-launch-btn" data-open-wa-tut="single">
                    <span class="ag-tut-flow-ic is-single" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M5 20a7 7 0 0 1 14 0"/></svg></span>
                    <span class="ag-tut-flow-copy"><strong>Chat with one person</strong><small>DM with a friend, partner, or family</small></span>
                    <span class="ag-tut-flow-play" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg></span>
                  </button>
                  <button type="button" class="ag-tut-launch-btn" data-open-wa-tut="group">
                    <span class="ag-tut-flow-ic is-group" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="3.5"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a3.5 3.5 0 0 1 0 6.75"/></svg></span>
                    <span class="ag-tut-flow-copy"><strong>Group chat</strong><small>Friends, family, or college group</small></span>
                    <span class="ag-tut-flow-play" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg></span>
                  </button>
                </div>
              </div>
              <button type="button" class="ag-tut-launch-preview" data-open-wa-tut="menu" aria-label="Play interactive WhatsApp export tutorial">
                <div class="ag-tut-mini-phone" aria-hidden="true">
                  <span class="ag-tut-mini-island"></span>
                  <div class="ag-tut-mini-row"><i></i><span></span></div>
                  <div class="ag-tut-mini-row is-hi"><i></i><span></span><b class="ag-tut-mini-ring"></b></div>
                  <div class="ag-tut-mini-row"><i></i><span></span></div>
                  <div class="ag-tut-mini-bar"><i></i></div>
                </div>
                <span class="ag-tut-mini-play"><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg><span>Play tutorial</span></span>
              </button>
            </div>
          ` : `
            <div class="guide-panel-top">
              <div>
                <div class="card-title" style="font-size:20px">${esc(activeGuide.name)} step-by-step</div>
                <div class="card-sub" style="margin-top:3px">${activeGuide.steps.length} simple steps · follow the red boxes</div>
              </div>
              <span class="guide-file-badge">File: ${esc(activeGuide.output)}</span>
            </div>

            <div class="guide-steps-grid">
              ${activeGuide.steps.map((st, idx) => `
                <article class="g-step-card">
                  <img class="g-step-img" src="${st.img}" alt="${esc(activeGuide.name)} step ${idx + 1}: ${esc(st.title)}" loading="lazy" decoding="async" />
                  <div class="g-step-body">
                    <span class="g-step-kicker">Step ${idx + 1} of ${activeGuide.steps.length}</span>
                    <h3 class="g-step-title">${esc(st.title)}</h3>
                    <p class="g-step-desc">${esc(st.desc)}</p>
                  </div>
                </article>
              `).join('')}
            </div>
          `}

          <div class="guide-note">
            <span><strong>Tip:</strong> ${esc(activeGuide.note)} <a href="${activeGuide.helpUrl}" target="_blank" rel="noopener noreferrer" style="font-weight:700;margin-left:4px">${esc(activeGuide.helpLabel)}</a></span>
            <button type="button" class="btn-primary" id="btn-scroll-upload" style="padding:7px 14px;font-size:12.5px">Got my file — upload ↑</button>
          </div>
        </div>
      </section>
    </div>
  `;

  const launchTutorial = (flow = null) => openWhatsAppTutorial({
    flow: flow === 'single' || flow === 'group' ? flow : null,
    onUploadClick: () => {
      document.getElementById('dropzone')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => document.getElementById('dropzone')?.focus(), 350);
    },
  });
  document.getElementById('btn-open-wa-tutorial')?.addEventListener('click', () => launchTutorial(null));
  appEl.querySelectorAll('[data-open-wa-tut]').forEach((btn) => {
    btn.addEventListener('click', () => launchTutorial(btn.dataset.openWaTut));
  });
  appEl.querySelectorAll('[data-jump-guide]').forEach((btn) => {
    btn.onclick = () => {
      if (btn.dataset.jumpGuide === 'whatsapp') { launchTutorial(null); return; }
      state.guidePlatform = btn.dataset.jumpGuide;
      render();
      setTimeout(() => document.getElementById('export-guide')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 40);
    };
  });
  appEl.querySelectorAll('.platform-tabs [data-guide]').forEach((btn) => {
    btn.onclick = () => {
      state.guidePlatform = btn.dataset.guide;
      render();
      document.getElementById('export-guide')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    };
  });
  document.getElementById('btn-scroll-upload')?.addEventListener('click', () => {
    document.getElementById('dropzone')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => document.getElementById('dropzone')?.focus(), 350);
  });

  const dz = document.getElementById('dropzone');
  const fi = document.getElementById('file-input');
  document.getElementById('hero-splash')?.addEventListener('click', (e) => {
    e.stopPropagation();
    cycleSplash(e.currentTarget);
    if (state.theme === 'bubblegum') popCandyBurst(e.currentTarget);
  });
  document.querySelector('.preview-seal-sticker')?.addEventListener('click', (e) => {
    e.stopPropagation();
    popCandyBurst(e.currentTarget);
  });
  document.getElementById('btn-upload-err-dismiss')?.addEventListener('click', (e) => {
    e.stopPropagation();
    state.uploadError = null;
    render();
  });
  document.getElementById('btn-upload-err-guide')?.addEventListener('click', (e) => {
    e.stopPropagation();
    document.getElementById('export-guide')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  document.getElementById('btn-choose')?.addEventListener('click', (e) => { e.stopPropagation(); fi?.click(); });
  document.getElementById('upload-error-banner')?.addEventListener('click', (e) => e.stopPropagation());
  dz?.addEventListener('click', () => fi?.click());
  dz?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fi?.click(); }
  });
  if (fi) fi.onchange = (e) => { handleFiles(e.target.files); e.target.value = ''; };
  if (dz) {
    dz.ondragover = (e) => { e.preventDefault(); dz.classList.add('drag'); };
    dz.ondragleave = (e) => { if (!dz.contains(e.relatedTarget)) dz.classList.remove('drag'); };
    dz.ondrop = (e) => { e.preventDefault(); dz.classList.remove('drag'); handleFiles(e.dataTransfer.files); };
  }
  document.getElementById('url-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const url = document.getElementById('inp-chat-url')?.value.trim();
    if (!url || state.urlBusy) return;
    state.urlBusy = true;
    state.uploadError = null;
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
        if (state.parsed.dateAmbiguity?.ambiguous) { render(); return; }
        state.participants = detectParticipants(state.parsed.messages);
        startSetupWizard();
      }
    } catch (err) {
      state.uploadError = { message: err?.message || 'Could not load that link.' };
    } finally {
      state.urlBusy = false;
      render();
      if (state.uploadError) {
        document.getElementById('upload-error-banner')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  });
  document.getElementById('btn-resume')?.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (!state.savedArchive?.skeleton) return;
    let rawMsgs = state.savedArchive.messages || [];
    const oldMeta = state.savedArchive.skeleton.meta || {};
    const hasPlaceholder = isInstagramPlaceholder(oldMeta.youName) || isInstagramPlaceholder(oldMeta.partnerName);
    if (!rawMsgs.length && hasPlaceholder && state.savedArchive.ensureAllLoaded) {
      try { rawMsgs = await state.savedArchive.ensureAllLoaded(); } catch { rawMsgs = []; }
    }
    let namesRecovered = false;
    const recovery = recoverInstagramNames(rawMsgs);
    if (recovery.suggestions.length) {
      const lookup = (name) => {
        const key = String(name || '').normalize('NFKC').trim().toLocaleLowerCase();
        return recovery.suggestions.find((x) => String(x.original || '').normalize('NFKC').trim().toLocaleLowerCase() === key)?.name || name;
      };
      try {
        const rebuilt = await runWorkerBuild({ messages: recovery.messages,
          youName: lookup(oldMeta.youName), partnerName: lookup(oldMeta.partnerName),
          modeOverride: oldMeta.modeOverride || 'auto', partnerFilter: 'all',
          phraseOverrides: oldMeta.phraseOverrides || {} });
        rawMsgs = recovery.messages;
        state.savedArchive.skeleton = rebuilt;
        state.savedArchive.messages = rawMsgs;
        namesRecovered = true;
      } catch (err) {
        console.warn('Could not rebuild archive after name recovery:', err);
      }
    }
    const beforeCat = state.savedArchive.skeleton?.verdict?.category;
    const beforeVer = state.savedArchive.skeleton?.verdict?.version;
    state.skeleton = hydrateArchive(state.savedArchive.skeleton, rawMsgs);
    state.daysGridLimit = 60;
    state.monthFilter = 'all';
    state._archiveGen += 1;
    state.modeOverride = state.skeleton.meta?.modeOverride || 'auto';
    state.partnerFilter = state.skeleton.meta?.partnerFilter || 'all';
    state.parsed = {
      messages: rawMsgs,
      months: state.savedArchive.months || [],
      loadMonth: state.savedArchive.loadMonth,
      iterMonths: state.savedArchive.iterMonths,
      ensureAllLoaded: state.savedArchive.ensureAllLoaded,
      mediaIndex: state.savedArchive.mediaIndex || createLazyMediaIndex(),
    };
    if (namesRecovered || beforeCat !== state.skeleton.verdict?.category || beforeVer !== state.skeleton.verdict?.version) {
      saveArchive(state.skeleton, rawMsgs, state.savedArchive.mediaIndex).catch(() => {});
    }
    render();
  });
  document.getElementById('btn-story-sample')?.addEventListener('click', async e => {
    e.stopPropagation();
    try {
      const response = await fetch('sample_story.txt');
      if (!response.ok) throw new Error('Example unavailable.');
      const messages = parseWhatsAppText(await response.text(), 'DMY');
      state.parsed = { source: 'story-example', messages, mediaIndex: createLazyMediaIndex() };
      state.participants = detectParticipants(messages);
      state.tab = 'timeline';
      await finalizeSkeleton('Asha', 'Kabir', { persist: false });
      addIllustrativeStoryReading(state.skeleton, messages);
      render();
    } catch { alert('Could not load the story example.'); }
  });
  document.getElementById('btn-sample')?.addEventListener('click', async (e) => {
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
  });
  initChatTryCarousel();
}

/* ---------- AI Panel (kept invisible under the hood — auto-uses configured engine/key silently) ---------- */
function renderAiPanel() {
  if (!state.aiBusy && !state.pendingAiAction) return '';
  const pInfo = providerInfo();
  const statusLine = state.aiStatus || 'Writing richer stories…';
  if (state.aiBusy) {
    const msgs = state.parsed?.messages || state.savedArchive?.messages || [];
    const pctNum = Number(state.aiPct) || 0;
    return `
      <div class="ag-ai-lens-wrap">
        ${renderAgLensScanner({
          titleHtml: `Afterglow is <span class="ed-mark">reading deeper</span>`,
          sub: statusLine,
          msgs,
          pct: pctNum > 0 ? pctNum : null,
          compact: true,
          showCancel: true,
          footLeft: 'Reading your chat',
          footRight: pctNum > 0 ? `${Math.round(pctNum)}% complete` : 'Scanning exchanges…',
        })}
      </div>
    `;
  }
  return `
    <div class="ai-bar">
      <div class="row-gap" style="min-width:0">
        <span class="ai-dot" aria-hidden="true"></span>
        <span class="card-sub" style="font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(statusLine)}</span>
      </div>
      ${state.pendingAiAction?.type === 'polish' ? renderConsentBanner(pInfo) : ''}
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
        lightbox?.classList.remove('hidden');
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

/* ---------- v116: Playful Helpers (Day Stamps, Canvas Poster PNG Export, Story Poster Bands) ---------- */
const DAY_STAMP_OPTIONS = ['❤️', '😂', '☕', '🔥', '🌙', '✨', '🌱', '🌸', '🦋', '🧋', '🍀', '👑'];
const STAMP_3D_MAP = {
  '❤️': { url: notoAnim('2764_fe0f'), fallback: fluent3d('Red heart', 'red_heart_3d.png'), label: 'Heart', motion: 'stk-beat' },
  '😂': { url: notoAnim('1f602'), fallback: fluent3d('Face with tears of joy', 'face_with_tears_of_joy_3d.png'), label: 'Funny', motion: 'stk-wobble' },
  '☕': { url: notoAnim('2615'), fallback: fluent3d('Hot beverage', 'hot_beverage_3d.png'), label: 'Coffee', motion: 'stk-wobble' },
  '🔥': { url: notoAnim('1f525'), fallback: fluent3d('Fire', 'fire_3d.png'), label: 'Peak', motion: 'stk-flicker' },
  '🌙': { url: notoAnim('1f31d'), fallback: fluent3d('Crescent moon', 'crescent_moon_3d.png'), label: 'Late night', motion: 'stk-bob' },
  '✨': { url: fluent3d('Sparkles', 'sparkles_3d.png'), fallback: notoAnim('2728'), label: 'Magic', motion: 'stk-spin-slow' },
  '🌱': { url: fluent3d('Seedling', 'seedling_3d.png'), fallback: notoAnim('1f331'), label: 'Growth', motion: 'stk-bob' },
  '🌸': { url: notoAnim('1f338'), fallback: fluent3d('Cherry blossom', 'cherry_blossom_3d.png'), label: 'Blossom', motion: 'stk-bob' },
  '🦋': { url: fluent3d('Sparkling heart', 'sparkling_heart_3d.png'), fallback: notoAnim('1f98b'), label: 'Vibe', motion: 'stk-bob' },
  '🧋': { url: notoAnim('1f9cb'), fallback: fluent3d('Teacup without handle', 'teacup_without_handle_3d.png'), label: 'Boba', motion: 'stk-wobble' },
  '🍀': { url: notoAnim('1f340'), fallback: fluent3d('Seedling', 'seedling_3d.png'), label: 'Lucky', motion: 'stk-wobble' },
  '👑': { url: notoAnim('1f451'), fallback: fluent3d('Crown', 'crown_3d.png'), label: 'Iconic', motion: 'stk-wobble' },
};
function stamp3dHtml(em, cls = 'stamp-3d-img') {
  const entry = STAMP_3D_MAP[em];
  const safeEm = esc(em || '');
  if (!entry) return `<span class="${esc(cls)}-fallback">${safeEm}</span>`;
  return `<img class="${esc(cls)} ${entry.motion}" src="${esc(entry.url)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-fallback-src="${esc(entry.fallback)}" data-fallback-cls="${esc(cls)}-fallback" data-fallback-emoji="${safeEm}" />`;
}
const AWARD_3D_MAP = {
  '🔥': { url: notoAnim('1f525'), fallback: fluent3d('Fire', 'fire_3d.png'), motion: 'stk-flicker' },
  '⚡': { url: notoAnim('26a1'), fallback: fluent3d('High voltage', 'high_voltage_3d.png'), motion: 'stk-flicker' },
  '📝': { url: notoAnim('1f4da'), fallback: fluent3d('Memo', 'memo_3d.png'), motion: 'stk-bob' },
  '🌙': { url: notoAnim('1f31d'), fallback: fluent3d('Crescent moon', 'crescent_moon_3d.png'), motion: 'stk-bob' },
  '🚀': { url: notoAnim('1f680'), fallback: fluent3d('Rocket', 'rocket_3d.png'), motion: 'stk-bob' },
  '🏆': { url: notoAnim('1f3c6'), fallback: fluent3d('Trophy', 'trophy_3d.png'), motion: 'stk-wobble' },
};
function award3dHtml(em) {
  const entry = AWARD_3D_MAP[em];
  const safeEm = esc(em || '✨');
  if (!entry) return `<span class="award-emo-fallback">${safeEm}</span>`;
  return `<img class="award-3d-img ${entry.motion}" src="${esc(entry.url)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-fallback-src="${esc(entry.fallback)}" data-fallback-cls="award-emo-fallback" data-fallback-emoji="${safeEm}" />`;
}
function dayStampKey(s = state.skeleton) {
  return `ag_stamps_v116_${(s?.meta?.youName || 'y')}_${(s?.meta?.partnerName || 'p')}_${s?.meta?.startDate || '0'}`.slice(0, 64);
}
function loadDayStamps(s) {
  try { return JSON.parse(localStorage.getItem(dayStampKey(s)) || '{}') || {}; } catch { return {}; }
}
function saveDayStamps(map, s) {
  try { localStorage.setItem(dayStampKey(s), JSON.stringify(map)); } catch {}
}

async function downloadSharePosterPng(kind = 'receipt') {
  try {
    const s = hydrateArchive(state.skeleton, state.parsed?.messages || state.savedArchive?.messages || []);
    const theme = state.theme === 'cafe' ? 'cafe' : (state.theme === 'anime' ? 'anime' : 'bubblegum');
    const canvas = await renderStoryCardCanvas(s, { style: kind, theme, hideNames: false });
    if (!canvas) {
      showToast('Could not save that card on this browser right now.', 'info');
      return;
    }
    const blob = await canvasToPngBlob(canvas);
    if (!blob) {
      showToast('Could not save that card right now — try again in a moment.', 'info');
      return;
    }
    downloadBlob(blob, `afterglow-${kind}-${s.meta.startDate || 'chat'}.png`);
  } catch (e) {
    console.warn('Poster export skipped:', e);
    showToast('Could not save that card right now — try again in a moment.', 'info');
  }
}

async function openStoryShareSheet(initialStyle = 'wrap') {
  try {
    const existing = document.getElementById('ag-share-sheet');
    if (existing) existing.remove();
    const s = hydrateArchive(state.skeleton, state.parsed?.messages || state.savedArchive?.messages || []);
    if (!s?.meta) {
      showToast('Open a chat first to create your Story card.', 'info');
      return;
    }
    const theme = state.theme === 'cafe' ? 'cafe' : (state.theme === 'anime' ? 'anime' : 'bubblegum');
    let currentStyle = STORY_CARD_STYLES.some((st) => st.id === initialStyle) ? initialStyle : 'wrap';
    let hideNames = false;
    let activeCanvas = null;
    let renderToken = 0;

    const backdrop = document.createElement('div');
    backdrop.id = 'ag-share-sheet';
    backdrop.className = 'ag-share-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-label', 'Share Afterglow Story Card');
    backdrop.innerHTML = `
      <div class="ag-share-modal">
        <div class="ag-share-head">
          <div>
            <h3>Share to Story</h3>
            <p>1080×1920 · Sized for Instagram Stories &amp; Status</p>
          </div>
          <button type="button" class="ag-share-close" id="ag-share-close" aria-label="Close">×</button>
        </div>
        <div class="ag-share-tabs" role="tablist" aria-label="Card style">
          ${STORY_CARD_STYLES.map((st) => `<button type="button" role="tab" class="ag-share-tab${st.id === currentStyle ? ' is-active' : ''}" data-card-style="${st.id}" aria-selected="${st.id === currentStyle}">${esc(st.label)}</button>`).join('')}
        </div>
        <div class="ag-share-stage">
          <div class="ag-share-preview-wrap" id="ag-share-preview-wrap">
            <span class="ag-share-loading">Rendering card…</span>
          </div>
        </div>
        <label class="ag-share-toggle">
          <input type="checkbox" id="ag-share-hide-names" />
          <span>Hide real names (show <strong>You &amp; Them</strong>)</span>
        </label>
        <div class="ag-share-actions">
          <button type="button" class="btn-primary ag-share-primary" id="ag-share-go">Share to Story</button>
          <button type="button" class="btn-secondary" id="ag-share-save">Save PNG</button>
        </div>
      </div>`;
    document.body.appendChild(backdrop);

    const previewWrap = backdrop.querySelector('#ag-share-preview-wrap');
    const close = () => {
      document.removeEventListener('keydown', onKey);
      backdrop.remove();
    };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });
    backdrop.querySelector('#ag-share-close')?.addEventListener('click', close);

    const updatePreview = async () => {
      const token = ++renderToken;
      previewWrap.innerHTML = '<span class="ag-share-loading">Rendering card…</span>';
      const canvas = await renderStoryCardCanvas(s, { style: currentStyle, theme, hideNames });
      if (token !== renderToken) return;
      if (!canvas) {
        previewWrap.innerHTML = '<span class="ag-share-loading">Could not render preview.</span>';
        return;
      }
      activeCanvas = canvas;
      canvas.className = 'ag-share-canvas';
      previewWrap.innerHTML = '';
      previewWrap.appendChild(canvas);
    };

    backdrop.querySelectorAll('[data-card-style]').forEach((btn) => {
      btn.addEventListener('click', () => {
        currentStyle = btn.getAttribute('data-card-style') || 'wrap';
        backdrop.querySelectorAll('[data-card-style]').forEach((b) => {
          const active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-selected', String(active));
        });
        updatePreview();
      });
    });

    backdrop.querySelector('#ag-share-hide-names')?.addEventListener('change', (e) => {
      hideNames = Boolean(e.target.checked);
      updatePreview();
    });

    backdrop.querySelector('#ag-share-go')?.addEventListener('click', async () => {
      if (!activeCanvas) return;
      await shareOrDownloadStoryCard(activeCanvas, {
        style: currentStyle,
        startDate: s.meta.startDate || 'chat',
        onToast: showToast,
      });
    });

    backdrop.querySelector('#ag-share-save')?.addEventListener('click', async () => {
      if (!activeCanvas) return;
      const blob = await canvasToPngBlob(activeCanvas);
      if (!blob) {
        showToast('Could not save that card right now.', 'info');
        return;
      }
      downloadBlob(blob, `afterglow-${currentStyle}-${s.meta.startDate || 'chat'}.png`);
      showToast('Saved 1080×1920 PNG — ready for Stories!');
    });

    await updatePreview();
  } catch (e) {
    console.warn('Share sheet skipped:', e);
    showToast('Could not open the Story card right now.', 'info');
  }
}

function eraIllustration(kind) {
  if (kind === 'late') return `<span class="era-art era-moon" aria-hidden="true">
    <svg viewBox="0 0 64 64" fill="none">
      <defs><linearGradient id="era-moon-g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff1b1"/><stop offset=".55" stop-color="#efb65d"/><stop offset="1" stop-color="#b66d32"/></linearGradient></defs>
      <path d="M39 7A25 25 0 1 0 57 42C40 49 22 35 25 19 27 13 32 9 39 7Z" fill="url(#era-moon-g)" stroke="#c88a45" stroke-width="1.2"/>
      <path d="M15 35c2 10 9 17 19 19" stroke="#fff0ba" stroke-opacity=".65" stroke-linecap="round"/>
      <path class="era-star" d="m47 9 1.8 5.2 5.2 1.8-5.2 1.8L47 23l-1.8-5.2L40 16l5.2-1.8L47 9Z" fill="#ffe5a0"/>
      <circle class="era-star" cx="57" cy="29" r="2" fill="#ffe5a0"/>
    </svg>
  </span>`;
  if (kind === 'quiet') return `<span class="era-art era-cup" aria-hidden="true">
    <svg viewBox="0 0 64 64" fill="none">
      <path class="era-steam" d="M23 18c-5-5 5-7 0-13m10 13c-5-5 5-7 0-13" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
      <path d="M43 27h5a7 7 0 0 1 0 14h-5" stroke="currentColor" stroke-width="3"/>
      <path d="M12 24h33v13a16 16 0 0 1-33 0V24Z" fill="currentColor" fill-opacity=".22" stroke="currentColor" stroke-width="2"/>
      <path d="M8 54h43" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
    </svg>
  </span>`;
  return '';
}

function renderConversationChapters(chapters = []) {
  if (!chapters.length) return '';
  return `<section class="poster-band chapter-band reveal-card" aria-label="Conversation threads">
    <div class="band-head">
      <span class="band-kicker">From your messages</span>
      <h2 class="band-title">Threads through the chat</h2>
      <p class="card-sub">Recurring words and topics, with examples from different days. Open a date to see its full context.</p>
    </div>
    <div class="chapter-grid">${chapters.map(c => `
      <article class="chapter-card">
        <div class="chapter-meta">${c.kind === 'phrase' ? 'Repeated wording' : 'Recurring topic'} · ${c.dayCount} days</div>
        <h3>${esc(c.title)}</h3>
        <p class="chapter-summary">Appears in ${c.count.toLocaleString()} messages across ${c.dayCount} days${c.speakerCount > 1 ? ` from ${c.speakerCount} speakers` : ''}.</p>
        ${c.examples.map((ex, i) => `
          <div class="chapter-example">
            <div class="chapter-example-head"><button type="button" class="date-chip" data-jump="${esc(ex.message.date)}">${esc(ex.message.date)} ↗</button><span>Example ${i + 1}</span></div>
            <p><strong>${esc(ex.message.sender)} · ${esc(ex.message.time)}</strong> “${esc(ex.message.text)}”</p>
            ${ex.next ? `<p class="chapter-next"><strong>Next from ${esc(ex.next.sender)} · ${esc(ex.next.time)}</strong> “${esc(ex.next.text)}”</p>` : ''}
          </div>`).join('')}
      </article>`).join('')}</div>
  </section>`;
}

/* ---------- VIEW 1: STORY (Wrapped × Magazine Spread + Editorial Chapters) ---------- */
function renderEditorialBlock(ed, s, rawCount) {
  const maxHr = Math.max(1, ...(ed.hourly || [0]));
  const peakHLabel = `${String(ed.peakHour || 0).padStart(2, '0')}:00`;
  if (!rawCount) {
    return `
      <section class="ed-block reveal-card" aria-label="Editorial chapters status">
        <div class="ed-chapter-head">
          <span class="ed-kicker">Editorial Report</span>
          <h2 class="ed-title">Loading full message chapters…</h2>
          <p class="card-sub">${state.edMessagesLoading ? 'Unpacking your saved on-device shards so we can compute starters, longest messages, and exact words.' : 'Upload or resume your chat archive to unlock full speaker, rhythm, opening-line, and word chapters.'}</p>
        </div>
      </section>
    `;
  }
  const hasStart = ed.starters?.length > 0;
  const hasLongest = ed.longestBySpeaker?.length > 0;
  const hasEnds = ed.firstExchange?.length || ed.lastExchange?.length;
  const hasWords = ed.topWords?.length || ed.topEmojis?.length;

  return `
    <div class="ed-chapters">
      ${ed.speakers?.length ? `
        <section class="ed-block reveal-card" aria-label="Who talks and who starts">
          <div class="ed-chapter-head">
            <span class="ed-kicker">Chapter 01</span>
            <h2 class="ed-title">Who talks, <span class="ed-mark">who starts</span></h2>
            <p class="card-sub">Message share and who starts conversations after 4+ hours quiet.</p>
          </div>
          <div class="ed-voice-stack" role="img" aria-label="Share of voice bar">
            ${ed.speakers.map((sp, i) => `<span style="width:${Math.max(2, sp.pct)}%;--bar-c:${sp.color};--bi:${i}" title="${esc(sp.name)}: ${sp.pct}%"></span>`).join('')}
          </div>
          <div class="ed-legend-grid">
            ${ed.speakers.map((sp) => `
              <button type="button" class="ed-legend-pill ag-pfp-trigger" data-set-pfp="${esc(sp.name)}" title="Click to add or change profile picture">
                ${avatarDotHtml(sp.name, sp.color)}
                <span class="ed-leg-name">${esc(sp.name)}</span>
                <strong class="ed-leg-val">${sp.pct}%</strong>
                <span class="ed-leg-sub">${sp.count.toLocaleString()}</span>
              </button>
            `).join('')}
          </div>
          ${hasStart ? `
            <div class="ed-subhead">Who texts first <span class="ed-sub-note">(after a break)</span></div>
            <div class="ed-bars">
              ${ed.starters.map((st, i) => `
                <div class="ed-bar-row">
                  <span class="ed-bar-lbl">${esc(st.name)}</span>
                  <span class="ed-bar-track">${st.pct > 0 ? `<i style="width:${st.pct}%;--bar-c:${st.color};--bi:${i}"></i>` : ''}</span>
                  <strong class="ed-bar-val">${st.pct}%</strong>
                </div>
              `).join('')}
            </div>
          ` : ''}
        </section>
      ` : ''}

      <section class="ed-block reveal-card" aria-label="Your rhythm">
        <div class="ed-chapter-head">
          <span class="ed-kicker">Chapter 02</span>
          <h2 class="ed-title">Your <span class="ed-mark">rhythm</span></h2>
          <p class="card-sub">Peak hour hits around <strong>${esc(peakHLabel)}</strong>, with <strong>${ed.after10Pct}%</strong> of messages sent late at night (10pm–4am).</p>
        </div>
        <div class="ed-rhythm-pills">
          ${ed.medianReplies.map((r) => `
            <div class="ed-stat-chip">
              ${avatarDotHtml(r.name, r.color)}
              <span class="ed-chip-lbl">${esc(r.name)} median reply</span>
              <strong>${esc(r.label)}</strong>
            </div>
          `).join('')}
          <div class="ed-stat-chip ed-chip-night">
            <span class="ed-swatch" style="--sw-c:var(--accent-2);background:var(--accent-2)" aria-hidden="true"></span>
            <span class="ed-chip-lbl">After 10pm</span>
            <strong>${ed.after10Pct}%</strong>
          </div>
          ${ed.recordDay ? `
            <button type="button" class="ed-stat-chip ed-chip-btn" data-jump="${esc(ed.recordDay.date)}">
              <span class="ed-swatch" style="--sw-c:var(--accent);background:var(--accent)" aria-hidden="true"></span>
              <span class="ed-chip-lbl">Record day (${esc(ed.recordDay.date)})</span>
              <strong>${ed.recordDay.total.toLocaleString()} msgs ↗</strong>
            </button>
          ` : ''}
        </div>
        <div class="ed-hour-strip" role="img" aria-label="24-hour message activity">
          ${ed.hourly.map((cnt, h) => {
            const pct = cnt ? Math.max(8, Math.round((cnt / maxHr) * 100)) : 4;
            const isPeak = h === ed.peakHour && cnt > 0;
            const isAnchor = h % 6 === 0;
            return `<div class="ed-h-col${isPeak ? ' is-peak' : ''}${isAnchor ? ' is-anchor' : ''}" style="--bi:${h}" title="${String(h).padStart(2, '0')}:00 — ${cnt.toLocaleString()} msgs"><i style="height:${pct}%"></i><span>${h}</span></div>`;
          }).join('')}
        </div>
      </section>

      ${hasLongest ? `
        <section class="ed-block reveal-card" aria-label="The longest message">
          <div class="ed-chapter-head">
            <span class="ed-kicker">Chapter 03</span>
            <h2 class="ed-title">The <span class="ed-mark">longest message</span></h2>
            <p class="card-sub">Your longest single message each.</p>
          </div>
          <div class="ed-rail ed-longest-grid">
            ${ed.longestBySpeaker.map((item) => {
              const isYou = item.sender === s.meta.youName;
              return `
              <article class="ed-quote-card">
                <div class="ed-quote-top">
                  <div class="ed-quote-who">
                    <strong>${esc(item.sender)}</strong>
                    ${item.date ? `<span class="ed-quote-date">${esc(item.date)}</span>` : ''}
                  </div>
                  <div class="ed-wc-stat">
                    <b>${Number(item.wordCount || 0).toLocaleString()}</b>
                    <span>words</span>
                  </div>
                </div>
                <blockquote class="ed-quote-body ${isYou ? 'is-you' : 'is-them'}">${esc(item.text)}</blockquote>
                <div class="ed-quote-foot">
                  ${item.date ? `<button type="button" class="date-chip" data-jump="${esc(item.date)}">${esc(item.date)} ↗</button>` : '<span></span>'}
                </div>
              </article>`;
            }).join('')}
          </div>
        </section>
      ` : ''}

      ${hasEnds ? `
        <section class="ed-block reveal-card" aria-label="Opening and latest exchange">
          <div class="ed-chapter-head">
            <span class="ed-kicker">Chapter 04</span>
            <h2 class="ed-title">Where it <span class="ed-mark">started &amp; stands</span></h2>
          </div>
          <div class="ed-ends-grid">
            <div class="ed-chat-card">
              <div class="ed-chat-head">
                <strong>Opening exchange</strong>
                ${ed.firstExchange[0]?.date ? `<button type="button" class="date-chip" data-jump="${esc(ed.firstExchange[0].date)}">${esc(ed.firstExchange[0].date)}</button>` : ''}
              </div>
              <div class="ed-chat-list">
                ${ed.firstExchange.map((m) => `
                  <div class="ed-bubble ${m.sender === s.meta.youName ? 'is-you' : 'is-them'}">
                    <span class="ed-bub-who">${esc(m.sender)}</span>
                    <span class="ed-bub-txt">${esc(m.text)}</span>
                  </div>
                `).join('')}
              </div>
            </div>
            <div class="ed-chat-card">
              <div class="ed-chat-head">
                <strong>Latest exchange</strong>
                ${ed.lastExchange[ed.lastExchange.length - 1]?.date ? `<button type="button" class="date-chip" data-jump="${esc(ed.lastExchange[ed.lastExchange.length - 1].date)}">${esc(ed.lastExchange[ed.lastExchange.length - 1].date)}</button>` : ''}
              </div>
              <div class="ed-chat-list">
                ${ed.lastExchange.map((m) => `
                  <div class="ed-bubble ${m.sender === s.meta.youName ? 'is-you' : 'is-them'}">
                    <span class="ed-bub-who">${esc(m.sender)}</span>
                    <span class="ed-bub-txt">${esc(m.text)}</span>
                  </div>
                `).join('')}
              </div>
            </div>
          </div>
        </section>
      ` : ''}

      ${hasWords ? `
        <section class="ed-block reveal-card" aria-label="Your words and emojis">
          <div class="ed-chapter-head">
            <span class="ed-kicker">Chapter 05</span>
            <h2 class="ed-title">Your <span class="ed-mark">words</span></h2>
            <p class="card-sub">Most repeated words and emojis across the archive.</p>
          </div>
          ${ed.topWords?.length ? `
            <div class="ed-word-cloud">
              ${ed.topWords.map((w, i) => `
                <span class="ed-word-pill ed-wp-${i % 5}">
                  <span class="ed-wp-word">${esc(w.word)}</span>
                  <strong class="ed-wp-cnt">${w.count.toLocaleString()}</strong>
                </span>
              `).join('')}
            </div>
          ` : ''}
          ${ed.topEmojis?.length ? `
            <div class="ed-emoji-strip">
              ${ed.topEmojis.map((em) => `
                <span class="ed-emo-chip"><span class="ed-emo-g" aria-hidden="true">${esc(em.emoji)}</span><strong>${em.count.toLocaleString()}</strong></span>
              `).join('')}
            </div>
          ` : ''}
        </section>
      ` : ''}
    </div>
  `;
}

function cvEvidenceBtn(ev, compact = false) {
  if (!ev || !ev.text) return '';
  const shown = compact && ev.text.length > 108 ? `${ev.text.slice(0, 105).replace(/\s+\S*$/, '')}…` : ev.text;
  return `<button type="button" class="dp-ev-chip" data-cv-date="${esc(ev.date || '')}" data-cv-time="${esc(ev.time || '')}" data-cv-sender="${esc(ev.sender || '')}" data-cv-text="${esc(ev.text)}">
    <span class="dp-ev-meta">${esc(ev.sender || 'Chat')}${ev.date ? ` · ${esc(ev.date)}` : ''}${ev.time ? ` · ${esc(ev.time)}` : ''}</span>
    <q>${esc(shown)}</q>
    <span class="dp-ev-cta">View context ↗</span>
  </button>`;
}

function renderDeepReportSection(deep, s) {
  const aiDeep = s?.meta?.aiExtras?.deep_reading;
  const aiQs = aiDeep?.big_questions?.length ? aiDeep.big_questions : s?.meta?.aiExtras?.deep_questions;
  const qs = Array.isArray(aiQs) && aiQs.length ? aiQs : (deep?.bigQuestions || []);
  const ksaItems = aiDeep?.keep_stop_ask?.items?.length ? aiDeep.keep_stop_ask.items : (deep?.keepStopAsk?.items || []);
  const ksaTitle = aiDeep?.keep_stop_ask?.title || deep?.keepStopAsk?.title || 'What to carry forward';
  const shiftSummary = aiDeep?.shift_summary || deep?.shift?.shiftSummary || '';
  const aiPatterns = Array.isArray(aiDeep?.patterns) && aiDeep.patterns.length ? aiDeep.patterns : null;
  const aiRituals = Array.isArray(aiDeep?.rituals) && aiDeep.rituals.length ? aiDeep.rituals : null;
  if (!deep && !qs.length) return '';
  const qBadges = ['pink', 'mint', 'gold', 'lavender'];
  const relLabel = s?.meta?.inferredLabel || deep?.mode || s?.meta?.mode || 'chat';
  const hasAi = Boolean(aiDeep || aiQs?.length);
  const busyPill = (state.mirrorBusy || state.aiBusy)
    ? `<span class="ed-signal-pill"><span class="ed-sig-dot" aria-hidden="true"></span>Reading…</span>`
    : `<span class="ed-signal-pill"><span class="ed-sig-dot" aria-hidden="true"></span>${hasAi ? 'Full Reading' : 'Preview'}</span>`;
  return `
    <div class="dp-wrap" aria-label="Deep reading">
      <section class="ed-block dp-hero reveal-card">
        <div class="dp-hero-top">
          <span class="ed-kicker">Deep Reading · ${esc(relLabel)}</span>
          ${busyPill}
        </div>
        <h2 class="dp-headline">${esc(aiDeep?.headline || s?.meta?.mirrorAiReport?.headline || deep?.headline || 'What stands out in this chat')}</h2>
        ${(aiDeep?.subhead || s?.meta?.mirrorAiReport?.verdict_line || deep?.subhead) ? `<p class="dp-subhead">${esc(aiDeep?.subhead || s?.meta?.mirrorAiReport?.verdict_line || deep?.subhead)}</p>` : ''}
      </section>

      ${qs.length ? `
        <section class="dp-q-grid" aria-label="Four big questions">
          ${qs.map((q, i) => `
            <article class="ed-block dp-q-card reveal-card">
              <div class="dp-q-head">
                <span class="dp-q-num dp-q-${qBadges[i % 4]}">${esc(q.num || i + 1)}</span>
                <h3 class="dp-q-title">${esc(q.question)}</h3>
              </div>
              ${q.statPill ? `<div class="dp-stat-pill">${esc(q.statPill)}</div>` : ''}
              <p class="dp-serif-prose">${esc(q.prose)}</p>
              ${q.evidence?.length ? `<div class="dp-ev-list">${q.evidence.slice(0, 2).map((ev) => cvEvidenceBtn(ev, true)).join('')}</div>` : ''}
            </article>
          `).join('')}
        </section>
      ` : ''}

      ${ksaItems.length ? `
        <section class="dp-ksa-card reveal-card" aria-label="${esc(ksaTitle)}">
          <div class="dp-ksa-head">
            <span class="dp-ksa-badge" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6h11M9 12h11M9 18h11"/><path d="m4 6 1.2 1.2L7.2 5"/><circle cx="5.2" cy="12" r="1.4" fill="currentColor" stroke="none"/><path d="M4.2 17.5a1.5 1.5 0 0 1 2.6-.9c.4.4.3 1-.3 1.4-.5.3-.7.5-.7.9"/></svg>
            </span>
            <div class="dp-ksa-head-copy">
              <span class="dp-ksa-kicker">Keep · Stop · Ask</span>
              <h3>${esc(ksaTitle)}</h3>
            </div>
          </div>
          <div class="dp-ksa-list">
            ${ksaItems.map((it) => {
              const rawTag = String(it?.tag || '').trim();
              const kind = /stop|adjust/i.test(rawTag) ? 'stop' : /ask|check/i.test(rawTag) ? 'ask' : 'keep';
              const icon = kind === 'stop'
                ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="7.86 2 16.14 2 22 7.86 22 16.14 16.14 22 7.86 22 2 16.14 2 7.86 7.86 2"/><line x1="9" y1="9" x2="15" y2="15"/><line x1="15" y1="9" x2="9" y2="15"/></svg>'
                : kind === 'ask'
                  ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M9.5 9a2.5 2.5 0 0 1 4.9.8c0 1.5-2.4 2-2.4 3.2"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>'
                  : '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
              return `
              <div class="dp-ksa-row is-${kind}">
                <span class="dp-ksa-tag is-${kind}">${icon}<span>${esc(rawTag || kind.toUpperCase())}</span></span>
                <p class="dp-ksa-text">${esc(it.text)}</p>
              </div>`;
            }).join('')}
          </div>
        </section>
      ` : ''}

      ${(deep?.shift?.rows?.length || shiftSummary) ? `
        <section class="ed-block reveal-card" aria-label="How the chat shifted over time">
          <div class="ed-chapter-head">
            <span class="ed-kicker">Over time</span>
            <h2 class="ed-title">Early, middle, <span class="ed-mark">and now</span></h2>
            ${shiftSummary ? `<p class="card-sub">${esc(shiftSummary)}</p>` : ''}
          </div>
          ${deep?.shift?.rows?.length ? `
            <div class="dp-shift-table">
              <div class="dp-shift-row dp-shift-hdr">
                <span>Signal</span>
                <span>${esc(deep.shift.periods?.early || 'Early')}</span>
                <span>${esc(deep.shift.periods?.middle || 'Middle')}</span>
                <span>${esc(deep.shift.periods?.latest || 'Latest')}</span>
              </div>
              ${deep.shift.rows.map((r) => `
                <div class="dp-shift-row">
                  <div class="dp-shift-lbl"><strong>${esc(r.label)}</strong>${r.takeaway ? `<small>${esc(r.takeaway)}</small>` : ''}</div>
                  <span class="dp-shift-val">${esc(r.early)}</span>
                  <span class="dp-shift-val">${esc(r.middle)}</span>
                  <span class="dp-shift-val dp-shift-latest">${esc(r.latest)}</span>
                </div>
              `).join('')}
            </div>
          ` : ''}
        </section>
      ` : ''}

      ${(aiPatterns || deep?.microPatterns?.length) ? `
        <section class="ed-block reveal-card" aria-label="What we noticed">
          <div class="ed-chapter-head">
            <span class="ed-kicker">What we noticed</span>
            <h2 class="ed-title">Patterns in the <span class="ed-mark">fine print</span></h2>
            <p class="card-sub">Tap any quoted line to open the full surrounding conversation.</p>
          </div>
          <div class="dp-mp-grid">
            ${aiPatterns ? aiPatterns.map((p) => `
              <article class="dp-mp-card">
                <div class="dp-mp-top">
                  <span class="dp-mp-cat">${esc(p.tag || 'Insight')}</span>
                </div>
                <h3 class="dp-mp-title">${esc(p.title)}</h3>
                <p class="dp-mp-body">${esc(p.prose || '')}</p>
                ${p.quote ? `<div class="dp-ev-list">${cvEvidenceBtn({ date: p.date || '', sender: p.sender || '', text: p.quote }, true)}</div>` : ''}
              </article>
            `).join('') : deep.microPatterns.map((p) => `
              <article class="dp-mp-card">
                <div class="dp-mp-top">
                  <span class="dp-mp-cat">${esc(p.category || 'Pattern')}</span>
                  ${p.metric ? `<span class="dp-mp-metric">${esc(p.metric)}</span>` : ''}
                </div>
                <h3 class="dp-mp-title">${esc(p.title)}</h3>
                <p class="dp-mp-body">${esc(p.body)}</p>
                ${p.evidence?.length ? `<div class="dp-ev-list">${p.evidence.slice(0, 2).map((ev) => cvEvidenceBtn(ev, true)).join('')}</div>` : ''}
              </article>
            `).join('')}
          </div>
        </section>
      ` : ''}

      ${((aiRituals || deep?.rituals?.length) || deep?.comeback) ? `
        <div class="dp-split">
          ${(aiRituals || deep?.rituals?.length) ? `
            <section class="ed-block reveal-card" aria-label="Daily habits">
              <div class="ed-chapter-head">
                <span class="ed-kicker">Daily habits</span>
                <h2 class="ed-title">Recurring <span class="ed-mark">rituals</span></h2>
              </div>
              <div class="dp-ritual-list">
                ${aiRituals ? aiRituals.map((r) => `
                  <article class="dp-ritual-card">
                    <div class="dp-ritual-top"><strong>${esc(r.title)}</strong></div>
                    <p class="dp-mp-body">${esc(r.detail || '')}</p>
                  </article>
                `).join('') : deep.rituals.map((r) => `
                  <article class="dp-ritual-card">
                    <div class="dp-ritual-top">
                      <strong>${esc(r.label)}</strong>
                      <span class="dp-mp-metric">${esc(r.hoursLabel)} · ${r.activeDays}d</span>
                    </div>
                    <p class="dp-mp-body">${esc(r.summary)}</p>
                    ${r.evidence?.[0] ? cvEvidenceBtn(r.evidence[0], true) : ''}
                  </article>
                `).join('')}
              </div>
            </section>
          ` : ''}
          ${deep?.comeback ? `
            <section class="ed-block reveal-card" aria-label="Longest silence and comeback">
              <div class="ed-chapter-head">
                <span class="ed-kicker">Longest Gap</span>
                <h2 class="ed-title">${deep.comeback.daysGap} days quiet, <span class="ed-mark">then back</span></h2>
                <p class="card-sub">${esc(deep.comeback.note || '')}</p>
              </div>
              <div class="dp-comeback-stack">
                <div class="dp-cb-label">Before the silence</div>
                ${cvEvidenceBtn(deep.comeback.before, true)}
                <div class="dp-cb-gap">${deep.comeback.daysGap} days later</div>
                <div class="dp-cb-label">What broke the ice</div>
                ${cvEvidenceBtn(deep.comeback.after, true)}
              </div>
            </section>
          ` : ''}
        </div>
      ` : ''}
    </div>
  `;
}

function renderMirrorHalfCard(label, half, accentClass = '') {
  if (!half) return '';
  const summary = typeof half === 'string' ? half : half.summary;
  const strength = typeof half === 'object' ? half.strength : '';
  const blindSpot = typeof half === 'object' ? half.blind_spot : '';
  return `
    <article class="mr-half-card ${accentClass}">
      <div class="mr-half-kicker">${esc(label)}</div>
      ${summary ? `<p class="mr-half-summary">${esc(summary)}</p>` : ''}
      ${strength ? `
        <div class="mr-half-row is-strength">
          <span class="mr-half-tag">Strength</span>
          <p>${esc(strength)}</p>
        </div>
      ` : ''}
      ${blindSpot ? `
        <div class="mr-half-row is-blind">
          <span class="mr-half-tag">Blind spot</span>
          <p>${esc(blindSpot)}</p>
        </div>
      ` : ''}
    </article>
  `;
}

function renderMirrorReportSection(mirror, s) {
  if (!mirror) return '';
  const voice = ['mirror', 'warmth', 'coach'].includes(state.mirrorVoice) ? state.mirrorVoice : 'mirror';
  const voiceLabels = {
    mirror: ['Mirror', 'Candid observer'],
    warmth: ['Warmth', 'Repair & care lens'],
    coach: ['Coach', 'Action playbook'],
  };
  const activeNote = mirror.voice_notes?.[voice] || mirror.verdict_line || '';
  const audit = mirror.quoteAudit || { total: 0, verified: 0, dropped: 0 };
  const isExternal = mirror.source === 'ai' || mirror.source === 'pasted';
  const badgeText = isExternal
    ? 'Quotes checked against your chat'
    : (state.mirrorBusy ? 'Reading…' : 'Quick preview');
  const badgeCls = audit.dropped > 0 ? 'is-warn' : isExternal ? 'is-ai' : 'is-local';
  const savedCtx = s?.meta?.mirrorContext || '';
  const pInfo = providerInfo();
  const hasKeyOrWorker = Boolean(state.geminiKey || state.workerUrl || (typeof globalThis !== 'undefined' && (globalThis.LanguageModel || globalThis.ai?.languageModel)));
  const dateChip = (dt) => dt && /^\d{4}-\d{2}-\d{2}$/.test(dt)
    ? `<button type="button" class="date-chip" data-jump="${esc(dt)}">${esc(dt)} ↗</button>`
    : '';
  const renderFlagItem = (item, kind) => {
    const point = typeof item === 'string' ? item : item?.point || '';
    const advice = typeof item === 'object' ? String(item?.advice || '').trim() : '';
    if (!point) return '';
    return `
      <li class="mr-flag-item mr-flag-${kind}">
        <p class="mr-flag-point">${esc(point)}</p>
        ${item?.quote ? `<blockquote class="mr-mini-quote">“${esc(item.quote)}”</blockquote>` : ''}
        ${advice ? `<p class="mr-flag-advice"><span class="mr-advice-lbl">Try this</span>${esc(advice)}</p>` : ''}
        ${(item?.date || item?.sender) ? `
          <div class="mr-flag-meta">
            ${item.sender ? `<span>${esc(item.sender)}</span>` : ''}
            ${dateChip(item.date)}
          </div>
        ` : ''}
      </li>
    `;
  };

  return `
    <section class="mr-section reveal-card" id="mirror-report" aria-label="The Mirror Report">
      <div class="mr-hero">
        <div class="mr-hero-top">
          <div class="mr-kicker-row">
            <span class="ed-kicker">The Mirror Report · ${esc(mirror.mode || s?.meta?.mode || 'chat')}</span>
            <span class="mr-source-pill">${esc(mirror.source === 'ai' ? 'Full Reading' : mirror.source === 'pasted' ? 'Imported' : 'Preview')}</span>
          </div>
          <span class="mr-verify-badge ${badgeCls}" title="Every quoted receipt is verified verbatim against your actual chat log">
            <span class="mr-verify-dot" aria-hidden="true"></span>${esc(badgeText)}
          </span>
        </div>

        <h2 class="mr-headline">${esc(mirror.headline)}</h2>
        ${mirror.verdict_line ? `<p class="mr-verdict">${esc(mirror.verdict_line)}</p>` : ''}

        <div class="mr-voice-bar" role="group" aria-label="Mirror Report voice">
          <div class="mr-voice-pills">
            ${Object.entries(voiceLabels).map(([id, [lbl]]) => `
              <button type="button" class="mr-voice-pill ${voice === id ? 'active' : ''}" data-mirror-voice="${id}" aria-pressed="${voice === id ? 'true' : 'false'}">${esc(lbl)}</button>
            `).join('')}
          </div>
          <span class="mr-voice-hint">${esc(voiceLabels[voice][1])}</span>
        </div>

        ${activeNote ? `
          <div class="mr-voice-card">
            <span class="mr-voice-tag">${esc(voiceLabels[voice][0])} take</span>
            <p>${esc(activeNote)}</p>
          </div>
        ` : ''}
      </div>

      ${mirror.dynamic ? `
        <div class="mr-block">
          <h3 class="mr-block-title">How this actually runs</h3>
          <p class="mr-prose">${esc(mirror.dynamic)}</p>
        </div>
      ` : ''}

      ${mirror.shift_over_time ? `
        <div class="mr-block">
          <h3 class="mr-block-title">How it shifted over time</h3>
          <p class="mr-prose">${esc(mirror.shift_over_time)}</p>
        </div>
      ` : ''}

      ${Array.isArray(mirror.recurring_themes) && mirror.recurring_themes.length ? `
        <div class="mr-block">
          <h3 class="mr-block-title">What you actually talk about</h3>
          <div class="dp-mp-grid">
            ${mirror.recurring_themes.map((th) => {
              const title = typeof th === 'string' ? th : (th?.title || th?.theme || '');
              const detail = typeof th === 'object' ? (th?.detail || th?.note || '') : '';
              return title ? `<article class="dp-mp-card"><h3 class="dp-mp-title">${esc(title)}</h3>${detail ? `<p class="dp-mp-body">${esc(detail)}</p>` : ''}</article>` : '';
            }).join('')}
          </div>
        </div>
      ` : ''}

      ${(mirror.your_half || mirror.their_half) ? `
        <div class="mr-halves-grid${mirror.their_half ? '' : ' is-solo'}">
          ${renderMirrorHalfCard(`Your half (${s?.meta?.youName || 'You'})`, mirror.your_half, 'is-you')}
          ${mirror.their_half ? renderMirrorHalfCard(`Their half (${s?.meta?.partnerName || 'Them'})`, mirror.their_half, 'is-them') : ''}
        </div>
      ` : ''}

      ${mirror.turning_point ? `
        <div class="mr-turning-card">
          <div class="mr-turning-head">
            <div>
              <span class="mr-half-kicker">Turning Point</span>
              <h3 class="mr-turning-title">${esc(mirror.turning_point.label || 'Key shift')}</h3>
            </div>
            ${dateChip(mirror.turning_point.date)}
          </div>
          ${mirror.turning_point.quote ? `<blockquote class="mr-turning-quote">“${esc(mirror.turning_point.quote)}”${mirror.turning_point.sender ? ` <cite>— ${esc(mirror.turning_point.sender)}</cite>` : ''}</blockquote>` : ''}
          ${mirror.turning_point.note ? `<p class="mr-turning-note">${esc(mirror.turning_point.note)}</p>` : ''}
        </div>
      ` : ''}

      ${(mirror.green_flags?.length || mirror.watch_outs?.length) ? `
        <div class="mr-flags-grid">
          ${mirror.green_flags?.length ? `
            <div class="mr-flags-col">
              <h3 class="mr-block-title mr-t-green mr-flag-head"><span class="mr-flag-head-icon is-green" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></span>Green flags<span class="mr-flag-count">${mirror.green_flags.length}</span></h3>
              <ul class="mr-flag-list">${mirror.green_flags.map((it) => renderFlagItem(it, 'green')).join('')}</ul>
            </div>
          ` : ''}
          ${mirror.watch_outs?.length ? `
            <div class="mr-flags-col">
              <h3 class="mr-block-title mr-t-warn mr-flag-head"><span class="mr-flag-head-icon is-warn" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 9v4"/><path d="M12 17h.01"/><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/></svg></span>Watch outs<span class="mr-flag-count">${mirror.watch_outs.length}</span></h3>
              <ul class="mr-flag-list">${mirror.watch_outs.map((it) => renderFlagItem(it, 'warn')).join('')}</ul>
            </div>
          ` : ''}
        </div>
      ` : ''}

      ${mirror.receipts?.length ? `
        <div class="mr-block">
          <div class="mr-block-head">
            <h3 class="mr-block-title">Verified receipts</h3>
            <span class="mr-block-sub">Verbatim lines matched against your archive — click any date to jump to Timeline.</span>
          </div>
          <div class="mr-receipts-list">
            ${mirror.receipts.map((r) => `
              <article class="mr-receipt-card">
                <div class="mr-receipt-top">
                  <div class="mr-receipt-who">
                    <span class="mr-check" aria-hidden="true">✓</span>
                    <strong>${esc(r.sender || 'Chat')}</strong>
                    ${Number.isFinite(r.count) && r.count > 1 ? `<span class="mr-count-pill">${r.count}×</span>` : ''}
                  </div>
                  ${dateChip(r.date)}
                </div>
                <blockquote class="mr-receipt-quote">“${esc(r.quote)}”</blockquote>
                ${(r.note || r.label) ? `<p class="mr-receipt-note">${esc(r.note || r.label)}</p>` : ''}
              </article>
            `).join('')}
          </div>
        </div>
      ` : ''}

      ${(Array.isArray(mirror.unspoken) ? mirror.unspoken.length : Boolean(mirror.unspoken)) ? `
        <div class="mr-unspoken-card">
          <span class="mr-half-kicker">What goes unspoken</span>
          ${Array.isArray(mirror.unspoken)
            ? mirror.unspoken.map((u) => `<p style="margin-top:6px">${esc(u)}</p>`).join('')
            : `<p>${esc(mirror.unspoken)}</p>`}
        </div>
      ` : ''}

      ${mirror.next_moves?.length ? `
        <div class="mr-block">
          <h3 class="mr-block-title">Next moves</h3>
          <ol class="mr-moves-list">
            ${mirror.next_moves.map((mv, i) => `
              <li class="mr-move-item">
                <span class="mr-move-num">0${i + 1}</span>
                <p>${esc(mv)}</p>
              </li>
            `).join('')}
          </ol>
        </div>
      ` : ''}

      <div class="mr-context-wrap">
        <button type="button" class="mr-context-toggle" id="btn-mirror-context-toggle" aria-expanded="${state.mirrorContextOpen ? 'true' : 'false'}">
          <span>What doesn’t the chat show?${savedCtx ? ' · Context saved' : ''}</span>
          <span aria-hidden="true">${state.mirrorContextOpen ? '−' : '+'}</span>
        </button>
        ${state.mirrorContextOpen ? `
          <div class="mr-context-body">
            <p class="card-sub">Optional off-chat context (calls, living together, busy exams, distance) to make the Mirror reading even sharper.</p>
            <textarea class="textarea mr-textarea" id="txt-mirror-context" rows="3" maxlength="1200" placeholder="e.g. We mostly call after 9 PM, so texts look shorter than our real bond…">${esc(savedCtx)}</textarea>
            <div class="mr-context-actions">
              <button type="button" class="btn-primary" id="btn-mirror-context-save">Save context &amp; refresh</button>
              ${savedCtx ? '<button type="button" class="btn-ghost" id="btn-mirror-context-clear">Clear</button>' : ''}
            </div>
          </div>
        ` : ''}
      </div>

    </section>
  `;
}

function renderEmailReportSection(s, activeMirror, deep) {
  const email = state.mailAddress || '';
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
  const step = state.mailStep || 'email';
  const noteCls = state.mailStatusKind === 'error' ? ' is-error' : state.mailStatusKind === 'ok' ? ' is-ok' : '';
  const mailSvg = `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m3.5 6.5 8.5 6.5 8.5-6.5"/></svg>`;
  const mailCheckSvg = `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h7"/><path d="m3.5 6.5 8.5 6 8.5-6"/><path d="m16 19 2 2 4-4"/></svg>`;

  if (step === 'otp') {
    const digits = state.mailOtpDigits || ['', '', '', '', '', ''];
    return `
      <section class="mail-report-band reveal-card" id="email-report" aria-label="Verify email for report">
        <div class="mail-card">
          <div class="mail-icon-badge is-gold">${mailSvg}</div>
          <h2 class="mail-title">Check your email</h2>
          <p class="mail-sub">Enter the 6-digit code sent to <strong>${esc(email)}</strong>.</p>
          <div class="otp-row" role="group" aria-label="6-digit verification code">
            ${digits.map((d, i) => `<input type="text" inputmode="numeric" maxlength="1" pattern="[0-9]*" autocomplete="one-time-code" class="otp-box${d ? ' is-filled' : ''}" data-otp-idx="${i}" value="${esc(d)}" aria-label="Digit ${i + 1}" />`).join('')}
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-top:6px">
            <button type="button" class="mail-link-btn" id="btn-mail-change" style="margin:8px 0">Use a different email</button>
            <button type="button" class="mail-link-btn" id="btn-mail-resend" style="margin:8px 0">${state.mailBusy ? 'Sending…' : 'Resend code'}</button>
          </div>
          <div class="rgb-cta-wrap" style="margin-top:10px">
            <button type="button" class="rgb-cta-btn" id="btn-mail-verify" ${state.mailBusy ? 'disabled' : ''}>
              ${state.mailBusy ? '<span class="rgb-cta-spinner" aria-hidden="true"></span>' : ''}
              <span>${state.mailBusy ? 'Checking code…' : 'Verify &amp; send report'}</span>
            </button>
          </div>
          ${state.mailStatus ? `<p class="mail-status-note${noteCls}">${esc(state.mailStatus)}</p>` : ''}
        </div>
      </section>`;
  }

  return `
    <section class="mail-report-band reveal-card" id="email-report" aria-label="Send report to your email">
      <div class="mail-card">
        <div class="mail-icon-badge is-mint">${mailCheckSvg}</div>
        <h2 class="mail-title">${step === 'sent' ? 'Report sent!' : 'Your report will be sent here'}</h2>
        ${step === 'sent' ? `<p class="mail-sub">We delivered your report to <strong>${esc(email)}</strong>.</p>` : ''}
        <div class="mail-pill-wrap">
          <input type="email" class="mail-pill-input" id="inp-mail-report" placeholder="you@example.com" value="${esc(email)}" autocomplete="email" aria-label="Email address for report" />
          <span class="mail-check-badge${validEmail ? ' is-valid' : ''}" id="mail-check-badge" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
          </span>
        </div>
        <button type="button" class="mail-link-btn" id="btn-mail-clear">Wrong email? Use a different one</button>
        <div class="rgb-cta-wrap">
          <button type="button" class="rgb-cta-btn" id="btn-mail-create" ${state.mailBusy ? 'disabled' : ''}>
            ${state.mailBusy ? '<span class="rgb-cta-spinner" aria-hidden="true"></span>' : ''}
            <span>${state.mailBusy ? 'Sending…' : (step === 'sent' ? 'Send again' : 'Email me this report')}</span>
          </button>
        </div>
        ${state.mailStatus ? `<p class="mail-status-note${noteCls}">${esc(state.mailStatus)}</p>` : ''}
        ${state.mailUnconfigured ? `
          <div class="mail-demo-actions">
            <button type="button" class="btn-ghost" id="btn-mail-dl-html" style="padding:7px 14px;font-size:12.5px">Download HTML report</button>
          </div>
        ` : ''}
      </div>
    </section>`;
}

function renderStory() {
  const rawMsgs = state.parsed?.messages || state.savedArchive?.messages || [];
  if (!rawMsgs.length && (state.parsed?.ensureAllLoaded || state.savedArchive?.ensureAllLoaded) && !state.edMessagesLoading) {
    state.edMessagesLoading = true;
    ensureMessagesLoaded().finally(() => {
      state.edMessagesLoading = false;
      if (state.tab === 'story') render();
    });
  }
  const s = hydrateArchive(state.skeleton, rawMsgs);
  const effectiveMode = state.modeOverride !== 'auto' ? state.modeOverride : (s.meta.modeOverride || s.meta.mode);
  const mirrorCtx = s.meta.mirrorContext || '';
  const reportKey = `${s.meta.startDate}|${s.meta.endDate}|${rawMsgs.length}|${effectiveMode}|${s.meta.youName}|${s.meta.partnerName}|${mirrorCtx}`;
  let ed;
  let deep;
  let mirrorLocal;
  if (state.cachedReportKey === reportKey && state.cachedEditorial && (state.cachedDeepReport || !rawMsgs.length) && (state.cachedMirrorReport || !rawMsgs.length)) {
    ed = state.cachedEditorial;
    deep = state.cachedDeepReport;
    mirrorLocal = state.cachedMirrorReport;
  } else {
    ed = buildEditorialChapters(rawMsgs, s.days, s.meta);
    deep = rawMsgs.length ? buildDeepReport(rawMsgs, s.days, { ...s.meta, mode: effectiveMode }) : null;
    mirrorLocal = rawMsgs.length ? buildLocalMirrorReport(rawMsgs, s.days, { ...s.meta, mode: effectiveMode }, mirrorCtx) : null;
    if (rawMsgs.length) {
      state.cachedReportKey = reportKey;
      state.cachedEditorial = ed;
      state.cachedDeepReport = deep;
      state.cachedMirrorReport = mirrorLocal;
    }
  }
  const savedAiMirror = s.meta.mirrorAiReport;
  const activeMirror = savedAiMirror?.source === 'ai' ? savedAiMirror : ((savedAiMirror && savedAiMirror.mode === effectiveMode) ? savedAiMirror : mirrorLocal);
  const recoveredName = state.parsed?.messages?.find(m => m.nameRecoveryReason && m.originalSender);
  const maxHour = Math.max(1, ...s.story.hourly.map((x) => x.total));
  const st = s.psychStats || {};
  const peakHr = peakArchiveHour(s.story.hourly);
  const totMsgs = (s.story.you_total + s.story.partner_total) || 1;
  const youPct = Math.round((s.story.you_total / totMsgs) * 100);
  const partnerPct = 100 - youPct;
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
  const mm = moodMeta(s);
  const r = 44;
  const c = 2 * Math.PI * r;
  const youLen = (youPct / 100) * c;
  const streakVal = rawMsgs.length ? ed.streakDays : (s.arc?.metrics?.longestStreak || 0);
  const fallbackSignal = (s.meta.messageCount >= 800 && s.meta.dayCount >= 14)
    ? { label: 'Excellent signal', tone: 'high', note: `${s.meta.messageCount.toLocaleString()} messages across ${s.meta.dayCount} days` }
    : (s.meta.messageCount >= 120 && s.meta.dayCount >= 4)
      ? { label: 'Strong signal', tone: 'mid', note: `${s.meta.messageCount.toLocaleString()} messages across ${s.meta.dayCount} days` }
      : { label: 'Light sample', tone: 'low', note: `${s.meta.messageCount.toLocaleString()} messages` };
  const sig = rawMsgs.length ? ed.signal : fallbackSignal;

  return `
    <section class="wrapped-poster">
      ${themeMiniStickersHtml(4, 'ag-story-amb')}
      <div class="wrapped-top">
        <div style="min-width:0;flex:1">
          <div class="ed-hero-meta">
            <span class="mono">${esc(s.meta.startDate)} – ${esc(s.meta.endDate)} · ${esc(s.meta.youName)} &amp; ${esc(s.meta.partnerName)}</span>
            <span class="ed-signal-pill ed-sig-${sig.tone}" title="${esc(sig.note)}"><span class="ed-sig-dot" aria-hidden="true"></span>${esc(sig.label)}</span>
          </div>
          <h1 class="wrapped-title"><span class="hl-a">${esc(s.meta.youName)}</span> &amp; <span class="hl-b">${esc(s.meta.partnerName)}</span> — Story</h1>
          <p class="card-sub" style="color:var(--text);opacity:.88;max-width:620px">${esc(s.meta.inferredLabel && activeMirror?.verdict_line ? `${s.meta.inferredLabel} · ${activeMirror.verdict_line}` : `${mm.title} · ${mm.desc}`)}</p>
          ${recoveredName ? `<p class="name-recovery-note">Suggested name: <strong>${esc(recoveredName.sender)}</strong> · from ${esc(recoveredName.nameRecoveryReason)}. You can edit it below.</p>` : ''}
          <div class="mode-strip">
            <button type="button" class="btn-primary" id="btn-goto-report" style="padding:5px 13px;font-size:12px">📝 Open Report</button>
            <button type="button" class="btn-secondary" id="btn-share-story-wrap" style="padding:5px 13px;font-size:12px">↗ Share Story</button>
            <button type="button" class="btn-secondary" id="btn-goto-verdict" style="padding:5px 12px;font-size:12px">🔮 What are we?</button>
            <button type="button" class="btn-ghost" id="btn-goto-quiz" style="padding:5px 12px;font-size:12px">✨ Take Quiz</button>
            <button type="button" class="btn-ghost" id="btn-replay-walkthrough" style="padding:5px 12px;font-size:12px">▶ Story recap</button>
            ${(state.parsed?.messages?.length || state.parsed?.months?.length) && s.meta.youName !== s.meta.partnerName ? '<button type="button" class="btn-ghost" data-edit-names>Edit chat names</button>' : ''}
          </div>
        </div>
        <div class="wrapped-emoji-hero die-cut" aria-hidden="true">${verdict3dHtml(s.verdict?.id || 'locked', mm.emoji, 'verdict-3d-emoji verdict-3d-lg')}</div>
      </div>

      <div class="ed-rail ed-odo-rail" aria-label="Headline stats">
        ${odometerHtml(s.meta.messageCount.toLocaleString(), 'Total messages', `${s.meta.dayCount} active days`, 'navy')}
        ${odometerHtml(s.meta.dayCount, 'Active days', `peak ${peakHr.label}`, 'lavender')}
        ${odometerHtml(streakVal, 'Peak streak', 'days in a row', 'yellow')}
        ${odometerHtml(rawMsgs.length ? ed.longestSilenceDays : '—', 'Longest silence', rawMsgs.length ? 'days quiet' : 'loading shards', 'peach')}
      </div>
    </section>

    ${renderMirrorReportSection(activeMirror, s)}

    ${renderEditorialBlock(ed, s, rawMsgs.length)}

    ${renderDeepReportSection(deep, s)}

    ${s.meta.aiExtras?.story_lenses?.length ? `
      <section class="poster-band reveal-card" aria-label="What shapes this chat">
        <div class="band-head">
          <span class="band-kicker">Closer look</span>
          <h2 class="band-title">What really shapes <span class="hl-a">your dynamic</span></h2>
        </div>
        <div class="dp-mp-grid">
          ${s.meta.aiExtras.story_lenses.map((l) => `
            <article class="dp-mp-card">
              <div class="dp-mp-top"><span class="dp-mp-cat">${esc(l.tag || 'Insight')}</span></div>
              <h3 class="dp-mp-title">${esc(l.title)}</h3>
              <p class="dp-mp-body">${esc(l.summary)}</p>
            </article>
          `).join('')}
        </div>
      </section>
    ` : ''}

    ${(!s.meta.aiExtras?.story_lenses?.length && s.conversationChapters?.length) ? renderConversationChapters(s.conversationChapters) : ''}

    ${(() => {
      // Band 2: Era / Vibe Strip (Early / Middle / Latest)
      const all = s.days || [];
      const third = Math.max(1, Math.ceil(all.length / 3));
      const slices = [
        ['Chapter 1', all.slice(0, third)],
        ['Chapter 2', all.slice(third, third * 2)],
        ['Latest Era', all.slice(third * 2)],
      ].filter(([, arr]) => arr.length > 0);
      if (slices.length < 2) return '';
      const eraEmoji = (avg, late) => late >= 25 ? '🌙' : avg >= 8 ? '🔥' : avg >= 6.5 ? '✨' : '☕';
      const eraLabel = (avg, late) => late >= 25 ? 'Late-Night Era' : avg >= 8 ? 'Peak Energy Era' : avg >= 6.5 ? 'Easy Flow Era' : 'Quiet Check-In Era';
      return `
        <section class="poster-band reveal-card" aria-label="Your chat chapters">
          <div class="band-head">
            <span class="band-kicker">Your Evolution</span>
            <h2 class="band-title">From <span class="hl-a">day one</span> to <span class="hl-b">right now</span></h2>
          </div>
          <div class="era-strip">
            ${slices.map(([ch, arr], i) => {
              const avg = (arr.reduce((sum, d) => sum + (Number(d.score) || 0), 0) / arr.length).toFixed(1);
              const late = Math.round(arr.reduce((sum, d) => sum + (d.rhythm?.late_pct || 0), 0) / arr.length);
              const msgs = arr.reduce((sum, d) => sum + (d.total || 0), 0);
              return `
                <button type="button" class="era-card ${late >= 25 ? 'era-late' : Number(avg) < 6.5 ? 'era-quiet' : ''}" data-jump="${arr[0].date}" style="--tilt:${i === 0 ? -1.4 : i === 2 ? 1.4 : 0}deg">
                  <div class="era-top"><span class="era-ch">${ch}</span>${eraIllustration(late >= 25 ? 'late' : Number(avg) < 6.5 ? 'quiet' : '') || `<span class="era-emo">${eraEmoji(Number(avg), late)}</span>`}</div>
                  <div class="era-name">${eraLabel(Number(avg), late)}</div>
                  <div class="era-dates">${arr[0].date.slice(5)} → ${arr[arr.length - 1].date.slice(5)}</div>
                  <div class="era-meter"><i style="width:${Math.min(100, Math.round(Number(avg) * 10))}%"></i></div>
                  <div class="era-meta">${msgs.toLocaleString()} msgs · avg ${avg}/10</div>
                </button>`;
            }).join('')}
          </div>
        </section>`;
    })()}

    ${(() => {
      const quiet = (s.days || []).filter(d => d.score >= 4 && d.score < 6 && (d.rhythm?.late_pct || 0) < 25)
        .sort((a, b) => b.total - a.total)[0];
      const late = (s.days || []).filter(d => (d.rhythm?.late_pct || 0) >= 25)
        .sort((a, b) => (b.rhythm?.late_pct || 0) - (a.rhythm?.late_pct || 0))[0];
      const picks = [
        { day: quiet, kind: 'quiet', title: 'Quiet check-in', detail: quiet ? `${quiet.total} messages · ${quiet.score}/10` : '' },
        { day: late, kind: 'late', title: 'Late-night moment', detail: late ? `${late.rhythm.late_pct}% after midnight` : '' }
      ].filter(p => p.day);
      if (!picks.length) return '';
      return `<section class="poster-band story-night-band reveal-card" aria-label="Quiet and late-night moments">
        <div class="band-head"><span class="band-kicker">Conversation rhythms</span><h2 class="band-title">Quiet &amp; after midnight</h2></div>
        <div class="story-rhythm-grid">${picks.map(p => `<button type="button" class="story-rhythm-card rhythm-${p.kind}" data-jump="${p.day.date}">
          ${eraIllustration(p.kind)}<span><strong>${p.title}</strong><small>${p.day.date} · ${p.detail}</small></span><span aria-hidden="true">↗</span>
        </button>`).join('')}</div>
      </section>`;
    })()}

    ${(() => {
      // Band 3: Collectible Superlative Sticker Wall
      const busiest = (s.days || []).slice().sort((a, b) => b.total - a.total)[0];
      const warmest = (s.days || []).slice().sort((a, b) => b.score - a.score)[0];
      const nightDay = (s.days || []).slice().sort((a, b) => (b.rhythm?.late_pct || 0) - (a.rhythm?.late_pct || 0))[0];
      const doubleTexter = (st.youMsgsPerTurn ?? 1) >= (st.partnerMsgsPerTurn ?? 1) ? s.meta.youName : s.meta.partnerName;
      const essayist = (st.youAvgChars ?? 0) >= (st.partnerAvgChars ?? 0) ? s.meta.youName : s.meta.partnerName;
      const starter = (st.youInitPct ?? 50) >= 50 ? s.meta.youName : s.meta.partnerName;
      const awards = [
        { emo: '🔥', title: 'Biggest Flood', who: busiest ? `${busiest.total} msgs` : '—', date: busiest?.date, color: 'var(--accent)', rot: -4 },
        { emo: '⚡', title: 'Double-Texter', who: doubleTexter, date: busiest?.date, color: 'var(--accent-2)', rot: 3 },
        { emo: '📝', title: 'Storyteller', who: essayist, date: warmest?.date, color: 'var(--accent-3)', rot: -2 },
        { emo: '🌙', title: 'Night Owl Peak', who: nightDay ? `${nightDay.rhythm?.late_pct || 0}% late` : '—', date: nightDay?.date, color: 'var(--accent-2)', rot: 4 },
        { emo: '🚀', title: 'Ice Breaker', who: starter, date: s.days?.[0]?.date, color: 'var(--accent)', rot: -3 },
        { emo: '🏆', title: 'Warmest Day', who: warmest ? `${warmest.score}/10` : '—', date: warmest?.date, color: 'var(--green)', rot: 2 },
      ];
      return `
        <section class="poster-band open-band reveal-card" aria-label="Chat award stickers">
          <div class="band-head">
            <span class="band-kicker">Sticker Sheet</span>
            <h2 class="band-title">Your chat’s <span class="hl-a">hall of fame</span></h2>
            <p class="card-sub">Tap any sticker to jump right to the day it happened.</p>
          </div>
          <div class="award-wall">
            ${awards.map((a) => `
              <button type="button" class="award-sticker" style="--st-c:${a.color}" ${a.date ? `data-jump="${a.date}"` : ''}>
                <span class="award-emo" aria-hidden="true">${award3dHtml(a.emo)}</span>
                <span class="award-lbl">${esc(a.title)}</span>
                <span class="award-who">${esc(a.who)}</span>
              </button>`).join('')}
          </div>
        </section>
        ${(s.crossDayPatterns?.length) ? `
          <section class="poster-band reveal-card" aria-label="Multi-day patterns">
            <div class="band-head">
              <span class="band-kicker">Across Days</span>
              <h2 class="band-title">Patterns we spotted <span class="hl-b">over time</span></h2>
              <p class="card-sub">Built from real shifts in timing, balance, care cues, and topics — tap any date chip to inspect.</p>
            </div>
            <div class="pattern-grid">
              ${s.crossDayPatterns.map((p) => `
                <article class="pattern-card">
                  <div class="pattern-top">
                    <span class="pattern-emo" aria-hidden="true">${p.icon || '📊'}</span>
                    <span class="pattern-metric">${esc(p.metric || '')}</span>
                  </div>
                  <h3 class="pattern-title">${esc(p.title)}</h3>
                  <p class="pattern-body">${esc(p.summary)}</p>
                  ${p.evidenceDates?.length ? `<div class="pattern-dates">${p.evidenceDates.map((dt) => `<button type="button" class="date-chip" data-jump="${esc(dt)}">${esc(dt)}</button>`).join('')}</div>` : ''}
                </article>
              `).join('')}
            </div>
          </section>` : ''}`;
    })()}

    ${(() => {
      // Band 4: Tilted Polaroid Quote Strip (AI-curated standout quotes + real context, zero junk!)
      const rawMsgsAll = state.parsed?.messages || state.savedArchive?.messages || [];
      const aiFramed = Array.isArray(s.meta?.aiExtras?.framed_lines)
        ? s.meta.aiExtras.framed_lines.filter((q) => q?.text && !isJunkFramedQuote(q.text))
        : [];
      let quotes = aiFramed.slice(0, 3);
      if (quotes.length < 3) {
        // Reuse verified receipts from Mirror Report / Verdict before falling back to local smart ranker
        const verifiedPool = [
          ...(Array.isArray(s.meta?.mirrorAiReport?.receipts) ? s.meta.mirrorAiReport.receipts.map((r) => ({
            who: r.sender || s.meta.youName,
            date: r.date || '',
            time: '',
            text: String(r.quote || '').trim(),
            why: String(r.note || r.label || '').trim(),
          })) : []),
          ...(Array.isArray(s.meta?.aiExtras?.verdict_override?.evidence) ? s.meta.aiExtras.verdict_override.evidence.map((e) => ({
            who: e.sender || s.meta.youName,
            date: e.date || '',
            time: '',
            text: String(e.quote || '').trim(),
            why: String(e.note || '').trim(),
          })) : []),
        ].filter((q) => q.text && !isJunkFramedQuote(q.text));
        const seen = new Set(quotes.map((q) => q.text.toLowerCase()));
        for (const v of verifiedPool) {
          if (quotes.length >= 3) break;
          const k = v.text.toLowerCase();
          if (seen.has(k)) continue;
          seen.add(k);
          quotes.push(v);
        }
        if (quotes.length < 3 && rawMsgsAll.length) {
          for (const loc of pickFramedLinesLocal(rawMsgsAll, s.meta, 6)) {
            if (quotes.length >= 3) break;
            const k = loc.text.toLowerCase();
            if (seen.has(k)) continue;
            seen.add(k);
            quotes.push(loc);
          }
        }
      }
      // Last-resort filtered scan if raw messages aren't currently in memory
      if (quotes.length < 3) {
        const seen = new Set(quotes.map((q) => q.text.toLowerCase()));
        for (const d of (s.days || []).slice().sort((a, b) => b.score - a.score || b.total - a.total)) {
          if (quotes.length >= 3) break;
          const m = (d.moments || []).find((x) => {
            const clean = String(x).replace(/^\[\d{2}:\d{2}\]\s*[^:]+:\s*/, '').trim();
            const k = clean.toLowerCase();
            return !isJunkFramedQuote(clean) && !seen.has(k);
          });
          if (m) {
            const match = /^\[(\d{2}:\d{2})\]\s*([^:]+):\s*(.+)$/.exec(m);
            const clean = (match ? match[3] : m).trim();
            seen.add(clean.toLowerCase());
            quotes.push({
              date: d.date,
              time: match ? match[1] : d.rhythm?.peak_hour || '',
              who: match ? match[2] : d.tone_tag,
              text: clean,
              why: d.tone_tag ? `From ${d.tone_tag.toLowerCase()}` : '',
            });
          }
        }
      }
      if (!quotes.length) return '';
      return `
        <section class="poster-band open-band reveal-card" aria-label="Polaroid highlights">
          <div class="band-head">
            <span class="band-kicker">Saved Moments</span>
            <h2 class="band-title">Lines worth <span class="hl-b">framing</span></h2>
          </div>
          <div class="polaroid-row">
            ${quotes.map((q, i) => `
              <button type="button" class="polaroid-card" data-jump="${esc(q.date)}" style="--rot:${i === 0 ? -2.8 : i === 1 ? 1.8 : -1.5}deg">
                <span class="polaroid-tape" aria-hidden="true"></span>
                <div class="polaroid-quote">“${esc(q.text)}”</div>
                ${q.why ? `<div class="polaroid-why">${esc(q.why)}</div>` : ''}
                <div class="polaroid-foot"><strong>${esc(q.who)}</strong><span>${esc(q.date)}${q.time ? ` · ${esc(q.time)}` : ''}</span></div>
              </button>`).join('')}
          </div>
        </section>`;
    })()}

    <div class="story-magazine">
      <div class="card">
        <div class="row-between hourly-head">
          <div class="hourly-head-copy">
            <div class="card-title">When you talk most</div>
            <p class="card-sub" id="hour-readout">Hover any bar to see messages sent in that hour</p>
          </div>
          <div class="row-gap mono hourly-legend">
            <span style="color:var(--you)">● ${esc(s.meta.youName)}</span>
            <span style="color:var(--partner)">● ${esc(s.meta.partnerName)}</span>
          </div>
        </div>
        <div class="hourly-chart">
          ${s.story.hourly.map((x) => {
            const yH = x.total ? Math.max(2, Math.round((x.you / maxHour) * 100)) : 0;
            const pH = x.total ? Math.max(2, Math.round((x.partner / maxHour) * 100)) : 0;
            const hh = String(x.h).padStart(2, '0');
            const isPeak = peakHr.label === `${hh}:00`;
            return `
              <div class="hour-col${isPeak ? ' is-peak' : ''}" data-hour="${hh}:00 · ${x.total} msgs (${esc(s.meta.youName)} ${x.you}, ${esc(s.meta.partnerName)} ${x.partner})">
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

      <div class="card">
        <div class="card-title">Who texts more</div>
        <div class="card-sub">${esc(s.meta.youName)} (${st.youMsgsPerTurn ?? 1} in a row) vs ${esc(s.meta.partnerName)} (${st.partnerMsgsPerTurn ?? 1} in a row)</div>
        <div class="donut-wrap">
          <div class="donut-ring">
            <svg width="120" height="120" viewBox="0 0 120 120">
              <circle cx="60" cy="60" r="${r}" fill="none" stroke="var(--partner)" stroke-width="14" />
              <circle cx="60" cy="60" r="${r}" fill="none" stroke="var(--you)" stroke-width="14" stroke-dasharray="${youLen.toFixed(1)} ${c.toFixed(1)}" stroke-linecap="round" />
            </svg>
            <div class="donut-center">
              <div class="donut-num">${s.meta.dayCount}</div>
              <div class="donut-sub">days</div>
            </div>
          </div>
          <div class="donut-legend">
            <div class="donut-row"><span class="donut-key"><span class="legend-swatch" style="background:var(--you)"></span><span class="donut-name">${esc(s.meta.youName)}</span></span><span class="mono">${youPct}% (${s.story.you_total.toLocaleString()})</span></div>
            <div class="donut-row"><span class="donut-key"><span class="legend-swatch" style="background:var(--partner)"></span><span class="donut-name">${esc(s.meta.partnerName)}</span></span><span class="mono">${partnerPct}% (${s.story.partner_total.toLocaleString()})</span></div>
          </div>
        </div>
        <div class="card-sub" style="font-size:12px">Avg length: ${st.youAvgChars ?? 0} vs ${st.partnerAvgChars ?? 0} characters per text.</div>
      </div>
    </div>

    ${s.arc?.metrics ? `
      <section class="addictive-grid" aria-label="Chat highlights">
        <div class="stat-card">
          <span class="stat-icon" aria-hidden="true"><img class="vc-stk-img stat-icon-img stk-flicker" src="${esc(notoAnim('1f525'))}" alt="" decoding="async" referrerpolicy="no-referrer" data-fallback-cls="stat-icon-fb" data-fallback-emoji="🔥" /></span>
          <div class="stat-val">${s.arc.metrics.longestStreak}d</div>
          <div class="stat-lbl">Longest daily streak</div>
        </div>
        <button type="button" class="stat-card" data-jump="${esc(s.arc.metrics.biggestFlood.date)}">
          <span class="stat-icon" aria-hidden="true"><img class="vc-stk-img stat-icon-img stk-bob" src="${esc(notoAnim('1f4ac'))}" alt="" decoding="async" referrerpolicy="no-referrer" data-fallback-cls="stat-icon-fb" data-fallback-emoji="💬" /></span>
          <div class="stat-val">${s.arc.metrics.biggestFlood.total}</div>
          <div class="stat-lbl">Busiest day (${esc(s.arc.metrics.biggestFlood.date)}) ↗</div>
        </button>
        <div class="stat-card">
          <span class="stat-icon" aria-hidden="true"><img class="vc-stk-img stat-icon-img stk-bob" src="${esc(notoAnim('1f31d'))}" alt="" decoding="async" referrerpolicy="no-referrer" data-fallback-cls="stat-icon-fb" data-fallback-emoji="🌙" /></span>
          <div class="stat-val">${s.arc.metrics.nightOwlAvg}%</div>
          <div class="stat-lbl">Late-night (00:00–04:59)</div>
        </div>
        ${s.arc.metrics.whiplash ? `
          <button type="button" class="stat-card" data-jump="${esc(s.arc.metrics.whiplash.date)}">
            <span class="stat-icon" aria-hidden="true"><img class="vc-stk-img stat-icon-img stk-wobble" src="${esc(notoAnim('1f4c9'))}" alt="" decoding="async" referrerpolicy="no-referrer" data-fallback-cls="stat-icon-fb" data-fallback-emoji="📉" /></span>
            <div class="stat-val">${esc(s.arc.metrics.whiplash.drop)}</div>
            <div class="stat-lbl">Biggest dip (${esc(s.arc.metrics.whiplash.date)}) ↗</div>
          </button>
        ` : `
          <div class="stat-card">
            <span class="stat-icon" aria-hidden="true"><img class="vc-stk-img stat-icon-img stk-bob" src="${esc(notoAnim('1f4da'))}" alt="" decoding="async" referrerpolicy="no-referrer" data-fallback-cls="stat-icon-fb" data-fallback-emoji="⌨️" /></span>
            <div class="stat-val">${st.youAvgChars ?? 0}/${st.partnerAvgChars ?? 0}</div>
            <div class="stat-lbl">Avg chars (you / them)</div>
          </div>
        `}
      </section>
    ` : ''}

    ${s.story.speakers?.length > 2 ? `
      <div class="card" style="margin-bottom:16px">
        <div class="row-between">
          <div>
            <div class="card-title">Group speakers (${s.story.speakers.length})</div>
            <div class="card-sub">Focus on conversations between ${esc(s.meta.youName)} and one speaker${state.partnerFilter !== 'all' ? ` (currently ${esc(state.partnerFilter)})` : ''}</div>
          </div>
          ${state.partnerFilter !== 'all' ? `<button type="button" class="btn-ghost" data-partner="all">Show all speakers</button>` : ''}
        </div>
        <div class="row-gap" style="margin-top:12px">
          ${s.story.speakers.slice(0, 12).map((sp) => `
            <button type="button" class="filter-pill ${state.partnerFilter === sp.name ? 'active' : ''}" ${sp.name === s.meta.youName ? 'disabled' : `data-partner="${esc(sp.name)}"`}>${esc(sp.name)} · ${sp.count.toLocaleString()} (${sp.pct}%)</button>
          `).join('')}
        </div>
      </div>
    ` : ''}

    <div class="story-split">
      <div class="card">
        <div class="card-title">Emoji leaderboard</div>
        <p class="card-sub">Most expressive emojis dropped by each person</p>
        ${(s.story.top_emojis_you?.length || s.story.top_emojis_partner?.length) ? `
          <div class="emoji-board">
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
        ` : '<div class="empty-state" style="margin-top:12px">No emoji counts found in this export.</div>'}
      </div>

      <div class="card">
        <div class="card-title">${activeMirror?.recurring_themes?.length ? 'Main themes' : 'Recurring phrases'}</div>
        <p class="card-sub">${activeMirror?.recurring_themes?.length ? 'What came up most across your real conversations' : 'Click any peak day pill to jump straight to that date'}</p>
        ${activeMirror?.recurring_themes?.length ? `
          <div class="phrase-list">
            ${activeMirror.recurring_themes.map((th) => {
              const title = typeof th === 'string' ? th : (th?.title || th?.theme || '');
              const detail = typeof th === 'object' ? (th?.detail || th?.note || '') : '';
              return title ? `<div class="phrase-item"><div class="phrase-top"><span class="phrase-name">${esc(title)}</span></div>${detail ? `<p class="card-sub" style="margin-top:4px">${esc(detail)}</p>` : ''}</div>` : '';
            }).join('')}
          </div>
        ` : matchedPhrases.length ? `
          <div class="phrase-list">
            ${matchedPhrases.map((p) => {
              const yW = Math.round((p.you / p.total) * 100);
              return `
                <div class="phrase-item">
                  <div class="phrase-top">
                    <span class="phrase-name">${esc(p.label)}</span>
                    <span class="phrase-counts">${esc(s.meta.youName)} ${p.you} · ${esc(s.meta.partnerName)} ${p.partner} · ${p.total}</span>
                  </div>
                  <div class="phrase-bar"><div class="split-you" style="width:${yW}%"></div><div class="split-partner" style="width:${100 - yW}%"></div></div>
                  ${p.top_day ? `<div class="phrase-foot"><span>Peak on</span><button type="button" class="date-chip" data-jump="${p.top_day}">${p.top_day}</button></div>` : ''}
                </div>
              `;
            }).join('')}
          </div>
          ${zeroPhrases.length ? `<div class="card-sub" style="margin-top:10px;font-size:12px">0 matches: ${esc(zeroPhrases.join(', '))}</div>` : ''}
        ` : `
          <div class="empty-state" style="margin-top:12px">
            <strong>No matches</strong> for the tracked phrase set (${esc(zeroPhrases.join(', ') || 'none')}).
            ${topTopics.length ? `<div style="margin-top:8px">Detected themes: ${topTopics.map(([t, cnt]) => `${esc(t)} (${cnt}d)`).join(' · ')}</div>` : ''}
          </div>
        `}
      </div>
    </div>

    ${s.insufficientData ? `
      <div class="notice-card">
        <div class="card-title" style="font-size:15px">Not enough data for habit patterns</div>
        <p class="card-sub" style="margin-top:4px">${esc(s.insufficientReason || `Short archive (${s.meta.dayCount} days).`)} Long-term pattern lenses wait for at least 7 days and 150 text messages so a brief sample isn't over-interpreted.</p>
      </div>
    ` : ''}

    <details class="story-section">
      <summary class="story-summary">
        <span>Archive summary &amp; media notes</span>
        <span class="story-summary-meta">${mediaSum.unAnalyzedCount ? `${mediaSum.unAnalyzedCount} non-text items` : 'All text'}</span>
      </summary>
      <div class="story-section-body">
        ${s.arc?.summary ? `<p class="card-sub" style="color:var(--text);margin-bottom:8px">${esc(s.arc.summary)}</p>` : ''}
        <ul class="obs-list">
          <li><strong>Volume split:</strong> ${esc(s.meta.youName)} sent ${youPct}% (${s.story.you_total.toLocaleString()}) · ${esc(s.meta.partnerName)} sent ${partnerPct}% (${s.story.partner_total.toLocaleString()}).</li>
          <li><strong>Timing:</strong> ${st.medianReplyMins ? `Median reply gap is ${st.medianReplyMins} min. ` : ''}Busiest hour across the archive is ${esc(peakHr.label)} (${peakHr.total} msgs).</li>
          ${mediaSum.unAnalyzedCount > 0 ? `<li><strong>Omitted media:</strong> ${mediaSum.unAnalyzedCount.toLocaleString()} non-text item(s) (${mediaSum.omitted ? `${mediaSum.omitted} omitted · ` : ''}${mediaSum.audio ? `${mediaSum.audio} voice · ` : ''}${mediaSum.videos ? `${mediaSum.videos} video · ` : ''}${mediaSum.stickers ? `${mediaSum.stickers} sticker · ` : ''}${mediaSum.sharedLinks ? `${mediaSum.sharedLinks} link` : ''}) counted in totals only.</li>` : ''}
        </ul>
      </div>
    </details>

    ${(() => {
      // Closing Thermal Chat Receipt Poster + Canvas 2D PNG Download
      const topEmoji = (s.story.top_emojis_you?.[0]?.e || s.story.top_emojis_partner?.[0]?.e || '✨');
      const pages = s.arc?.metrics?.approxBookPages || Math.max(1, Math.round((s.meta.messageCount * 6) / 250));
      return `
        <section class="poster-band open-band reveal-card" aria-label="Shareable chat receipt">
          <div class="receipt-wrap">
            <article class="receipt-paper">
              <div class="rcpt-brand">AFTERGLOW RECEIPT</div>
              <div class="rcpt-sub">ORDER #${String(s.meta.dayCount).padStart(4, '0')} · ${esc(s.meta.startDate)} → ${esc(s.meta.endDate)}</div>
              <div class="rcpt-dash"></div>
              <div class="rcpt-row"><span>CHAT</span><strong>${esc(s.meta.youName)} &amp; ${esc(s.meta.partnerName)}</strong></div>
              <div class="rcpt-row"><span>TOTAL MESSAGES</span><strong>${s.meta.messageCount.toLocaleString()}</strong></div>
              <div class="rcpt-row"><span>YOU / THEM</span><strong>${youPct}% / ${partnerPct}%</strong></div>
              <div class="rcpt-row"><span>ACTIVE DAYS</span><strong>${s.meta.dayCount} days</strong></div>
              <div class="rcpt-row"><span>PEAK HOUR</span><strong>${esc(peakHr.label)}</strong></div>
              <div class="rcpt-row"><span>TYPICAL REPLY</span><strong>${st.medianReplyMins ? `${st.medianReplyMins} min` : '—'}</strong></div>
              <div class="rcpt-row"><span>LONGEST STREAK</span><strong>${s.arc?.metrics?.longestStreak || 1} days</strong></div>
              <div class="rcpt-row"><span>BOOK EQUIVALENT</span><strong>~${pages} pages</strong></div>
              <div class="rcpt-row"><span>TOP EMOJI</span><strong>${topEmoji}</strong></div>
              <div class="rcpt-dash"></div>
              <div class="rcpt-barcode" aria-hidden="true"></div>
              <div class="rcpt-foot">AFTERGLOW · THANK YOU FOR CHATTING</div>
            </article>
            <button type="button" class="btn-primary" id="btn-dl-receipt" style="margin-top:16px">↗ Share Story Card</button>
          </div>
        </section>`;
    })()}

    ${renderEmailReportSection(s, activeMirror, deep)}

    ${(visibleLenses.length || visibleSpotted.length || hiddenCount > 0) ? `
      <details class="story-section">
        <summary class="story-summary">
          <span>Optional communication pattern lenses</span>
          <span class="story-summary-meta">${visibleLenses.length + visibleSpotted.length} shown${hiddenCount ? ` · ${hiddenCount} dismissed` : ''}</span>
        </summary>
        <div class="story-section-body">
          <div class="row-between" style="margin-bottom:12px">
            <p class="card-sub">Observational counts (length, reply gaps, questions, wording) as neutral lenses — not diagnoses or relationship advice.</p>
            <div class="row-gap">
              ${Object.keys(state.phraseOverrides || {}).length ? `<button type="button" class="btn-ghost" id="btn-reset-overrides">Reset banter marks (${Object.keys(state.phraseOverrides).length})</button>` : ''}
              ${hiddenCount > 0 ? `<button type="button" class="btn-ghost" id="btn-restore-insights">Restore ${hiddenCount} dismissed</button>` : ''}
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
                      <button type="button" class="btn-xs" data-dismiss-insight="${esc(key)}">Dismiss</button>
                    </div>
                    ${p.source ? `<div class="psych-source">${esc(p.source)}${st.languageProfile?.code === 'hinglish' ? ` · ${esc(st.languageProfile.label)}` : ''}</div>` : ''}
                    <div class="mono" style="margin:4px 0 6px">${esc(p.signal)}</div>
                    <div class="psych-body">${esc(p.meaning)}</div>
                    <div class="evidence-row">
                      ${(p.evidenceDates || []).map((dt) => `<button type="button" class="date-chip" data-jump="${dt}">${dt}</button>`).join('')}
                      ${p.triggerWord ? `<button type="button" class="btn-xs" style="margin-left:auto" data-override-word="${esc(p.triggerWord)}">Mark "${esc(p.triggerWord)}" as inside banter</button>` : ''}
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          ` : `<div class="empty-state">All pattern lenses are dismissed. Click "Restore ${hiddenCount} dismissed" above to show them again.</div>`}
        </div>
      </details>
    ` : ''}
  `;
}

/* ---------- VIEW 2: TIMELINE (Mood-Reactive Banner + Journal Feed) ---------- */
function renderLocalReadingControls() {
  return '';
}

function localDayButton() {
  return '';
}

function renderMobileReadingProgress() {
  if (!state.localReadingBusy) return '';
  return `<aside class="mobile-reading-progress" aria-label="Personal reading progress">
    <div class="mobile-reading-progress-copy">
      <span id="mobile-reading-status" role="status">${esc(state.localReadingStatus)}</span>
      <progress id="mobile-reading-progress" max="1" value="${state.localReadingProgress}" aria-label="Reading progress"></progress>
    </div>
    <button type="button" data-local-stop>Stop</button>
  </aside>`;
}

function isLocalProviderReady() {
  const caps = state.localCapabilities;
  return Boolean(caps && (state.localReadingProvider === 'chrome' ? caps.chrome !== 'unavailable' : caps.webllm));
}

async function checkLocalCapabilities() {
  if (state.localChecking) return;
  state.localChecking = true;
  try {
    state.localCapabilities = await getLocalModelCapabilities();
    if (state.localCapabilities.chrome === 'unavailable' && state.localCapabilities.webllm) {
      state.localReadingProvider = 'webllm';
    }
  } catch {
    state.localCapabilities = { chrome: 'unavailable', webllm: false };
  } finally {
    state.localChecking = false;
    if (state.tab === 'timeline') render();
  }
}

function renderGroundedReading(day) {
  const r = day.synthesis;
  const evidence = r.evidence || [];
  const youName = state.skeleton?.meta?.youName || '';
  const partnerName = state.skeleton?.meta?.partnerName || '';
  function inline(text) {
    // Only source text can become a clickable quote.
    const tokens = evidence.map(e => ({ e, quote: `“${e.text.replace(/[“”]/g, '"')}”` }))
      .sort((a, b) => b.quote.length - a.quote.length);
    const parts = [];
    let rest = String(text || '');
    while (rest) {
      let match = null, at = Infinity;
      for (const item of tokens) {
        const i = rest.indexOf(item.quote);
        if (i >= 0 && i < at) { match = item; at = i; }
      }
      if (!match) { parts.push(highlightMobileNames(esc(rest), youName, partnerName)); break; }
      parts.push(highlightMobileNames(esc(rest.slice(0, at)), youName, partnerName));
      parts.push(`<button type="button" class="q-chip scene-inline-quote" data-qdate="${esc(day.date)}" data-qkey="${esc(match.e.text)}">${highlightMobileNames(esc(match.quote), youName, partnerName)}</button>`);
      rest = rest.slice(at + match.quote.length);
    }
    return parts.join('');
  }
  function references(ids) {
    return `<span class="grounded-refs">${(ids || []).map(id => {
      const e = evidence.find(x => x.id === id);
      return e ? `<button type="button" class="q-chip scene-inline-quote" data-qdate="${esc(day.date)}" data-qkey="${esc(e.text)}">${esc(e.sender)} · ${esc(e.time)}</button>` : '';
    }).join(' ')}</span>`;
  }
  return `<section class="scene-reading" aria-label="Conversation reading">
    <div class="scene-heading"><span class="scene-kicker">The story</span><span class="scene-hint">Tap any quote for context</span></div>
    ${r.summary ? `<p class="scene-summary">${inline(r.summary)}</p>` : ''}
    <details class="scene-perspectives" open><summary>Read by person</summary>
      ${(r.perspectives || []).map(p => {
        const isYou = String(p.sender || '').trim().toLowerCase() === String(youName || 'you').trim().toLowerCase();
        return `<div class="scene-person ${isYou ? 'is-you' : 'is-partner'}"><strong>${esc(p.sender)}<span class="ag-m-colon" aria-hidden="true">:</span></strong><p>${inline(p.text)}</p></div>`;
      }).join('')}
    </details>
    <div class="ctx-drawer hidden" id="qctx-${esc(day.date)}"></div>
  </section>`;
}

function renderSynthesizedReading(day) {
  const r = day.synthesis;
  if (!r?.summary) return null;
  const youName = state.skeleton?.meta?.youName || '';
  const partnerName = state.skeleton?.meta?.partnerName || '';
  const hl = (t) => highlightMobileNames(esc(t), youName, partnerName);
  const byId = new Map((r.evidence || []).map(e => [e.id, e]));
  const refs = (ids, limit = 4) => `<div class="scene-quotes">${(ids || []).slice(0, limit).map(id => {
    const e = byId.get(id);
    return e ? `<button type="button" class="q-chip scene-quote" data-qdate="${esc(day.date)}" data-qkey="${esc(e.text)}">
      <span>${esc(e.sender)} · ${esc(e.time)}</span><q>${hl(e.text)}</q></button>` : '';
  }).join('')}</div>`;
  return `<section class="scene-reading" aria-label="Personal conversation reading">
    <div class="scene-heading"><span class="scene-kicker">Personal reading</span><span class="scene-hint">${r.source === 'illustrative' ? 'Hand-written fictional example' : r.source === 'local-rules' ? 'Source-linked reading' : 'Written on this device'}</span></div>
    ${r.source === 'local-model'
      ? `<div class="grounded-passages">${(r.takeaways || []).slice(0, 3).map(t => `
          <p>${hl(t.text)}</p>${refs(t.evidenceIds, 2)}`).join('')}</div>`
      : `<p class="scene-summary">${hl(r.summary)}</p>${refs(r.summaryEvidenceIds)}`}
    <div class="scene-perspectives">${(r.perspectives || []).map(p => {
      const isYou = String(p.sender || '').trim().toLowerCase() === String(youName || 'you').trim().toLowerCase();
      return `<div class="scene-person ${isYou ? 'is-you' : 'is-partner'}"><strong>${esc(p.sender)}<span class="ag-m-colon" aria-hidden="true">:</span></strong><p>${hl(p.text)}</p>${refs(p.evidenceIds, 2)}</div>`;
    }).join('')}</div>
    ${(r.source !== 'local-model' || r.takeaways?.length > 3) ? `
      <div class="scene-heading"><span class="scene-kicker">What stood out</span></div>
      <ul class="synthesis-takeaways">${(r.source === 'local-model' ? r.takeaways.slice(3) : r.takeaways || []).map(t => `<li><p>${hl(t.text)}</p>${refs(t.evidenceIds, 2)}</li>`).join('')}</ul>` : ''}
    <details class="scene-perspectives"><summary>Key moments in their words</summary>${refs((r.moments || []).map(m => m.id), 8)}</details>
    <div class="ctx-drawer hidden" id="qctx-${esc(day.date)}"></div>
  </section>`;
}

async function startLocalReading(selection) {
  if (state.localReadingBusy || !isLocalProviderReady()) return;
  const target = state.skeleton;
  const messages = await ensureMessagesLoaded();
  if (!target || !messages?.length) return;
  const days = selection === 'first' ? target.days.filter(d => d.total > 0 && d.synthesis?.source !== 'local-model').slice(0, 1)
    : selection === 'all' ? target.days.filter(d => d.synthesis?.source !== 'local-model')
    : target.days.filter(d => d.date === selection);
  if (!days.length) return;
  const controller = new AbortController();
  state.localReadingAbort = controller;
  state.localReadingBusy = true;
  state.localReadingProgress = 0;
  state.localReadingStatus = 'Preparing your reader…';
  state.localReadingDate = null;
  render();
  let accepted = 0, skipped = 0, outcome = '';
  try {
    const result = await runLocalReadings({
      days, messages: target.meta.partnerFilter && target.meta.partnerFilter !== 'all'
        ? messages.filter(m => m.sender === target.meta.youName || m.sender === target.meta.partnerFilter)
        : messages,
      youName: target.meta.youName, partnerName: target.meta.partnerName,
      provider: state.localReadingProvider, signal: controller.signal,
      onProgress(p) {
        if (state.skeleton !== target) return;
        state.localReadingDate = p.date || null;
        state.localReadingProgress = p.progress || 0;
        state.localReadingStatus = p.phase === 'reading'
          ? `Writing ${p.date} · ${p.index + 1} of ${p.total}` : p.text || 'Preparing reader…';
        const label = document.getElementById('local-reading-status');
        const bar = document.getElementById('local-reading-progress');
        if (label) label.textContent = state.localReadingStatus;
        if (bar) bar.value = state.localReadingProgress;
        const mobileLabel = document.getElementById('mobile-reading-status');
        const mobileBar = document.getElementById('mobile-reading-progress');
        if (mobileLabel) mobileLabel.textContent = state.localReadingStatus;
        if (mobileBar) mobileBar.value = state.localReadingProgress;
      },
      onDay(updated) {
        if (state.skeleton !== target || controller.signal.aborted) return;
        const i = target.days.findIndex(d => d.date === updated.date);
        if (i >= 0) { target.days[i] = updated; accepted++; }
      }
    });
    skipped = result.skipped;
    outcome = `Saved ${accepted} personal reading${accepted === 1 ? '' : 's'}.${result.fallback ? ` ${result.fallback} used source-linked wording because the draft could not be verified.` : ''}${skipped ? ` ${skipped} could not be verified and kept their existing reading.` : ''}`;
  } catch (error) {
    outcome = controller.signal.aborted || error?.name === 'AbortError'
      ? `Stopped. ${accepted} reading(s) completed.`
      : `Could not finish reading. ${accepted} reading(s) completed. ${error?.message || 'Please try again.'}`;
  } finally {
    if (state.skeleton === target) {
      if (accepted) {
        const m = target.meta;
        const totalLate = target.days.reduce((sum, d) => sum + (d.rhythm?.late_count || 0), 0);
        const lateAvg = Math.round(100 * totalLate / Math.max(1, messages.length));
        target.verdict = buildVerdict(target.days, messages, target.psychStats, m.youName, m.partnerName, m.mode, totalLate, lateAvg);
        if (state.parsed?.source !== 'story-example') {
          const saved = await saveArchive(target, messages, state.parsed?.mediaIndex);
          if (!saved?.saved) outcome += ' Browser storage could not save the archive.';
        }
      }
      state.localReadingStatus = outcome;
    }
    if (state.localReadingAbort === controller) {
      state.localReadingBusy = false;
      state.localReadingAbort = null;
      state.localReadingDate = null;
      if (state.skeleton === target) render();
    }
  }
}

function renderDailyReading(day) {
  if (day.aiEnriched) return null;
  if (day.synthesis?.source === 'local-rules') return renderGroundedReading(day);
  if (day.synthesis) return renderSynthesizedReading(day);
  if (!day.scenes?.length) return null;
  const youName = state.skeleton?.meta?.youName || '';
  const partnerName = state.skeleton?.meta?.partnerName || '';
  const hl = (t) => highlightMobileNames(esc(t), youName, partnerName);
  return `<section class="scene-reading" aria-label="Daily conversation reading">
    <div class="scene-heading"><span class="scene-kicker">Conversation reading</span><span class="scene-hint">Tap a quote for context</span></div>
    <p class="scene-summary">${hl(day.sceneSummary)}</p>
    <ol class="scene-list">${day.scenes.map(scene => `
      <li class="scene-item">
        <div class="scene-title"><span>${esc(scene.refs[0].time)}</span><strong>${hl(scene.title)}</strong></div>
        <p>${hl(describeDailyScene(scene))}</p>
        <div class="scene-quotes">${scene.refs.map(ref => `
          <button type="button" class="q-chip scene-quote" data-qdate="${esc(day.date)}" data-qtime="${esc(ref.time)}" data-qsender="${esc(ref.sender)}" data-qkey="${esc(ref.text)}">
            <span>${esc(ref.sender)} · ${esc(ref.time)}</span><q>${hl(ref.text)}</q>
          </button>`).join('')}</div>
      </li>`).join('')}</ol>
    ${new Set(day.scenes.flatMap(scene => scene.refs.map(r => r.sender))).size > 1 ? `
      <details class="scene-perspectives"><summary>Read by person</summary>
        ${[...new Set(day.scenes.flatMap(scene => scene.refs.map(r => r.sender)))].map(sender => {
          const isYou = String(sender || '').trim().toLowerCase() === String(youName || 'you').trim().toLowerCase();
          return `<div class="scene-person ${isYou ? 'is-you' : 'is-partner'}"><strong>${esc(sender)}<span class="ag-m-colon" aria-hidden="true">:</span></strong>
            ${day.scenes.filter(scene => scene.refs.some(r => r.sender === sender)).map(scene => {
              const ref = scene.refs.find(r => r.sender === sender);
              return `<p>${hl(describePersonScene(scene, sender))}
                <button type="button" class="q-chip" data-qdate="${esc(day.date)}" data-qtime="${esc(ref.time)}" data-qsender="${esc(ref.sender)}" data-qkey="${esc(ref.text)}">${hl(ref.text)}</button></p>`;
            }).join('')}
          </div>`;
        }).join('')}
      </details>` : ''}
    <div class="ctx-drawer hidden" id="qctx-${esc(day.date)}"></div>
  </section>`;
}

function renderTimeline() {
  const s = hydrateArchive(state.skeleton, state.parsed?.messages || state.savedArchive?.messages || []);
  const days = s.days.filter((d) => matchesMoodFilter(d) && (!state.search || `${d.date} ${d.tone_tag} ${d.reading} ${d.moments.join(' ')}`.toLowerCase().includes(state.search.toLowerCase())));
  const visibleDays = days.slice(0, state.timelineLimit);
  const filters = [['all', 'All'], ['high', 'Great days (8+)'], ['tension', 'Tense'], ['repair', 'Made up'], ['late', 'Late night']];
  const tpChips = (s.arc?.turning_points || []).map((tp) => {
    const m = /^(\d{4}-\d{2}-\d{2}):\s*(.+)$/.exec(tp);
    return m ? `<button type="button" class="tp-chip" data-jump="${m[1]}">${m[1]} · ${esc(m[2])}</button>` : '';
  }).join('');
  const st = s.psychStats || {};
  const avgPerDay = Math.round(s.meta.messageCount / Math.max(1, s.meta.dayCount));
  const peakHr = peakArchiveHour(s.story.hourly);
  const unAnalyzedMedia = s.meta.mediaSummary?.unAnalyzedCount || 0;
  const mm = moodMeta(s);
  const aiReady = state.engine !== 'local' && Boolean(state.workerUrl || state.geminiKey || (typeof globalThis !== 'undefined' && (globalThis.LanguageModel || globalThis.ai?.languageModel)));
  const sp = state.surprisePick;

  return `
    <header class="mood-hero-banner">
      <div class="mood-banner-inner">
        <div class="tl-title-row">
          <div class="tl-title-col">
            <div class="hero-eyebrow mono">${esc(s.meta.startDate)} – ${esc(s.meta.endDate)} · ${s.meta.dayCount} days</div>
            <h1 class="tl-title">${esc(s.meta.youName)} &amp; ${esc(s.meta.partnerName)}</h1>
            <div class="mood-big-badge">
              <span class="mood-big-icon" aria-hidden="true">${moodIconSvg(s.verdict?.id)}</span>
              <span class="mood-badge-copy">
                <strong class="mood-badge-title">${esc(mm.title)}</strong>
                <span class="mood-badge-sep" aria-hidden="true"></span>
                <span class="mood-badge-desc">${esc(mm.desc.replace(/\.$/, ''))}</span>
              </span>
            </div>
          </div>
          <div class="row-gap hero-cta-col">
            <button type="button" class="ripcord-wrap${state.surpriseBusy ? ' is-thinking' : ''}" id="ripcord-btn" ${state.surpriseBusy ? 'disabled' : ''} title="Jump to a surprising moment from this chat">
              <span class="ripcord-emblem">${surpriseMarkSvg()}</span>
              <span class="ripcord-copy">
                <span class="ripcord-lbl">${state.surpriseBusy ? 'Finding a day…' : 'Surprise day'}</span>
                <span class="ripcord-sub">${state.surpriseBusy ? 'Looking back' : 'Hidden moment'}</span>
              </span>
            </button>
          </div>
        </div>
        ${sp ? `
          <div class="surprise-card" role="region" aria-label="Surprise day discovery">
            <div class="surprise-card-top">
              <span class="surprise-kicker">${surpriseMarkSvg()}<span>${esc(sp.kicker)}</span></span>
              <button type="button" class="surprise-dismiss" id="btn-surprise-close" aria-label="Dismiss surprise">×</button>
            </div>
            <div class="surprise-card-body">
              <div class="surprise-headline">${esc(sp.headline)}</div>
              <p class="surprise-reason">${esc(sp.reason)}</p>
              ${sp.quote ? `<button type="button" class="q-chip surprise-quote" data-qdate="${esc(sp.date)}" data-qkey="${esc(sp.quote)}">“${esc(sp.quote)}”</button>` : ''}
            </div>
            <div class="surprise-card-foot">
              <span class="surprise-meta mono">${esc(sp.date)} · ${sp.score}/10 · ${sp.total} msgs</span>
              <div class="surprise-actions">
                <button type="button" class="surprise-btn-primary" id="btn-surprise-open" data-jump="${esc(sp.date)}">Open day</button>
                <button type="button" class="surprise-btn-ghost" id="btn-surprise-again">Another</button>
              </div>
            </div>
          </div>
        ` : ''}
        <div class="mobile-timeline-tools">
          <div class="mobile-timeline-actions">
            ${s.days[0] ? `<button type="button" class="mobile-read-days" data-jump="${esc(s.days[0].date)}">Read first day ↓</button>` : ''}
            <button type="button" class="mobile-surprise${state.surpriseBusy ? ' is-thinking' : ''}" data-mobile-surprise ${state.surpriseBusy ? 'disabled' : ''}>${surpriseMarkSvg()}<span>${state.surpriseBusy ? 'Scanning…' : 'Surprise day'}</span></button>
          </div>
        </div>
        <p class="card-sub hero-sub-note">Read the moments as they unfolded. Open any quote to see the surrounding conversation.</p>
        ${tpChips ? `<div class="tp-strip">${tpChips}</div>` : ''}
      </div>
    </header>

    ${renderLocalReadingControls()}
    <details class="archive-stats"><summary>Archive statistics &amp; charts</summary>
    ${s.arc?.summary ? `<p class="card-sub">${esc(s.arc.summary)}</p>` : ''}
    <div class="kpi-ribbon">
      <div class="kpi-cell"><div class="kpi-lbl">Messages</div><div class="kpi-val">${s.meta.messageCount.toLocaleString()}</div><div class="kpi-meta">${avgPerDay}/day avg</div></div>
      <div class="kpi-cell"><div class="kpi-lbl">Typical Reply</div><div class="kpi-val">${st.medianReplyMins ? `${st.medianReplyMins}m` : '—'}</div><div class="kpi-meta">Between you two</div></div>
      <div class="kpi-cell"><div class="kpi-lbl">Peak Hour</div><div class="kpi-val">${esc(peakHr.label)}</div><div class="kpi-meta">${peakHr.total} msgs overall</div></div>
      <div class="kpi-cell">
        <div class="kpi-lbl">Your Story</div>
        <div class="kpi-val" style="font-size:16px;margin-top:5px">${s.insufficientData ? 'Need more days' : `${s.psychology?.length || 0} patterns found`}</div>
        <button type="button" class="signal-link" id="btn-goto-story">See full Story →</button>
      </div>
    </div>

    ${unAnalyzedMedia > 0 ? `<div class="media-note">Note: ${unAnalyzedMedia.toLocaleString()} media items (voice notes, stickers, links, or omitted photos/videos) are counted in your totals, not read as text.</div>` : ''}

    ${renderAiPanel()}

    <div class="graph-card">
      <div class="row-between" style="margin-bottom:8px">
        <div>
          <div class="card-title">Mood &amp; activity over time</div>
          <div class="card-sub">Tap any dot, or use your arrow keys to jump between days</div>
        </div>
        <div class="row-gap">
          <div class="seg-group" role="group" aria-label="Range">
            ${['7', '14', '30', 'all'].map((r) => `<button type="button" class="seg-btn ${state.graphRange === r ? 'active' : ''}" data-range="${r}">${r === 'all' ? 'All' : `${r}D`}</button>`).join('')}
          </div>
          <button type="button" class="stepper-btn" data-step="-1" aria-label="Previous day">←</button>
          <button type="button" class="stepper-btn" data-step="1" aria-label="Next day">→</button>
        </div>
      </div>
      <div class="graph-wrap">
        <div class="graph-tip hidden" id="graph-tip"></div>
        <div class="graph-scroll" id="day-line-graph"></div>
      </div>
      <div class="legend-pill"><span class="legend-swatch"></span>Day score<span class="legend-ring"></span>Has photos${state.selectedDate ? ` · Selected ${esc(state.selectedDate)}` : ''}</div>
    </div>

    </details>
    <div class="filter-bar">
      <div class="filter-strip">
        ${filters.map(([id, lbl]) => `<button type="button" class="filter-pill ${state.moodFilter === id ? 'active' : ''}" data-mood="${id}">${lbl}</button>`).join('')}
      </div>
      <div class="row-gap">
        <input type="text" class="input" id="inp-search" style="width:220px;padding:7px 13px;border-radius:999px" placeholder="Search days..." value="${esc(state.search)}" />
        <span class="mono">${visibleDays.length}/${days.length}</span>
      </div>
    </div>

    <div class="day-feed">
      ${visibleDays.map((d) => {
        return `
          <article class="day-entry ${d.date === state.selectedDate ? 'selected' : ''}" data-tier="${scoreTier(d.score)}" id="day-${d.date}">
            <div class="day-head">
              <div>
                <div class="day-date">${esc(d.date)}</div>
                <div class="day-tone">${esc(d.aiEnriched ? d.tone_tag : ((d.scenes?.[0]?.title && !/^(?:A moment from the chat|A personal story surfaces|An attempt to clear the air)$/i.test(d.scenes[0].title)) ? d.scenes[0].title : d.tone_tag))}</div>
              </div>
              <div class="row-gap">${localDayButton(d)}<span class="score-pill" style="border-color:${scoreColor(d.score)}">${d.score} / 10</span></div>
            </div>
            ${renderDailyReading(d) || (d.mediaOnlyDay ? `
              <p class="card-sub" style="margin:6px 0 4px">Media or attachments only — no written messages on this day.</p>
            ` : `
              <div class="perspective">
                <div class="persp-col is-you"><div class="persp-lbl">${esc(s.meta.youName)}<span class="ag-m-colon" aria-hidden="true">:</span></div><div class="persp-body">${renderNarrativeWithQuotes(d.you_text, d.date, d.contexts, { youName: s.meta.youName, partnerName: s.meta.partnerName, splitBeats: true })}</div></div>
                <div class="persp-col is-partner"><div class="persp-lbl">${esc(s.meta.partnerName)}<span class="ag-m-colon" aria-hidden="true">:</span></div><div class="persp-body">${renderNarrativeWithQuotes(d.partner_text, d.date, d.contexts, { youName: s.meta.youName, partnerName: s.meta.partnerName, splitBeats: true })}</div></div>
              </div>
              <p class="reading-p"><span class="ag-m-reading-lbl" aria-hidden="true">READING:</span>${renderNarrativeWithQuotes(d.reading, d.date, d.contexts, { youName: s.meta.youName, partnerName: s.meta.partnerName, splitBeats: true })}</p>
              ${(d.aiEnriched && Array.isArray(d.takeaways) && d.takeaways.length) ? `
                <ul class="day-takeaways" aria-label="What stood out on this day">
                  ${d.takeaways.map((t) => `<li>${renderNarrativeWithQuotes(t, d.date, d.contexts, { youName: s.meta.youName, partnerName: s.meta.partnerName })}</li>`).join('')}
                </ul>
              ` : ''}
              ${(d.aiEnriched && Array.isArray(d.topics) && d.topics.length) ? `
                <div class="day-topics" aria-label="Topics from this day">
                  ${d.topics.map((tp) => `<span class="day-topic-pill">${esc(tp)}</span>`).join('')}
                </div>
              ` : ''}
              <div class="ctx-drawer hidden" id="qctx-${esc(d.date)}"></div>
            `)}
            <details class="day-data"><summary>Day breakdown</summary>
            <p class="card-sub">${d.total} messages · peak ${esc(d.rhythm.peak_hour)}${d.unAnalyzedMediaCount ? ` · ${d.unAnalyzedMediaCount} media items not read as text` : ''}</p>
            ${d.matrices ? `
              <div class="matrix-strip" aria-label="Day matrices">
                <span class="mx-pill" title="Activity & words compared to this chat's normal day">Activity <b>${d.matrices.volume}</b></span>
                <span class="mx-pill" title="Warmth, care & check-in words minus friction">Warmth <b>${d.matrices.warmth}</b></span>
                ${d.matrices.balance !== null && d.matrices.balance !== undefined ? `<span class="mx-pill" title="How evenly both sides spoke (100 = 50/50)">Balance <b>${d.matrices.balance}</b></span>` : ''}
                ${d.matrices.responsiveness !== null && d.matrices.responsiveness !== undefined ? `<span class="mx-pill" title="Reply speed compared to this chat's usual pace">Reply <b>${d.matrices.responsiveness}</b></span>` : ''}
                <span class="mx-pill" title="Banter, laughs, teasing & expressive energy">Banter <b>${d.matrices.playfulness}</b></span>
                <span class="mx-pill" title="Share of messages between midnight and 4:59 AM">Night <b>${d.matrices.nightOwl}%</b></span>
              </div>
            ` : ''}
            </details>
            ${d.moments.length ? `
              <details class="day-data day-moments-block"${isMobileViewport() ? ' open' : ''}><summary><span class="km-desk-lbl">Key messages</span><span class="km-mob-lbl">Key moments</span><span class="km-hint">Tap ● for context</span></summary>
              <div class="moments-list">
                ${d.moments.map((m, idx) => `
                  <div>
                    <button type="button" class="moment-btn" data-date="${d.date}" data-idx="${idx}">${formatMobileMomentHtml(m, s.meta.youName, s.meta.partnerName)}</button>
                    <div class="ctx-drawer hidden" id="ctx-${d.date}-${idx}"></div>
                  </div>
                `).join('')}
              </div></details>
            ` : ''}
            ${d.photos.length && state.parsed?.mediaIndex?.count ? `
              <div class="media-row">
                ${d.photos.slice(0, 6).map((p) => `<img class="media-thumb" data-media="${esc(p.file)}" alt="${esc(d.date)} · ${esc(p.time)} · ${esc(p.sender)}" loading="lazy" decoding="async" />`).join('')}
              </div>
            ` : ''}
          </article>
        `;
      }).join('')}
    </div>

    ${(days.length > visibleDays.length || visibleDays.length > 6) ? `
      <div class="load-more-wrap">
        ${days.length > visibleDays.length ? `<button type="button" class="btn-primary" id="btn-load-more">Show next 25 days (${days.length - visibleDays.length} left)</button>` : ''}
        ${visibleDays.length > 6 ? `<button type="button" class="btn-ghost" id="btn-scroll-top">↑ Top</button>` : ''}
      </div>
    ` : ''}
  `;
}

/* ---------- VIEW 3: CALENDAR (7-Column Beveled Cube Wall) ---------- */
function renderAllDays() {
  const allDays = state.skeleton.days;
  const byMonth = new Map();
  for (const d of allDays) {
    const ym = d.date.slice(0, 7);
    if (!byMonth.has(ym)) byMonth.set(ym, []);
    byMonth.get(ym).push(d);
  }
  const months = [];
  for (const [ym, arr] of byMonth.entries()) {
    const avg = (arr.reduce((sum, x) => sum + x.score, 0) / arr.length).toFixed(1);
    const label = new Date(`${ym}-01T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', year: '2-digit', timeZone: 'UTC' });
    months.push({ ym, label, count: arr.length, avg });
  }
  const filtered = state.monthFilter === 'all' ? allDays : allDays.filter((d) => d.date.startsWith(state.monthFilter));

  const stamps = loadDayStamps(state.skeleton);
  const stampCount = Object.keys(stamps).length;
  const activeStamp = state.activeStamp || '';
  return `
    <section class="cube-wall-card">
      ${themeMiniStickersHtml(2, 'ag-cal-amb')}
      <div class="row-between" style="align-items:flex-start;gap:14px">
        <div>
          <h1 class="card-title" style="font-size:26px">Every day at a glance <span class="hl-a">(${allDays.length} days)</span></h1>
          <p class="card-sub">${activeStamp ? `Stamp mode: click any day to slap a ${activeStamp} sticker on it` : 'Each 1–10 day rating blends activity, warmth, balance, reply speed, and banter vs this chat’s own normal — green = standout, pink = steady, amber = quiet/mixed, red = brief or tense.'}</p>
        </div>
        <div class="tier-legend" role="note" aria-label="Day rating guide">
          <span class="tl-dot" style="--c:var(--tier-high)" title="8–10: Warm, active, balanced back-and-forth"><i></i>8+ Peak</span>
          <span class="tl-dot" style="--c:var(--tier-mid)" title="6–7.9: Steady, comfortable everyday chat"><i></i>6+ Steady</span>
          <span class="tl-dot" style="--c:var(--tier-low)" title="4–5.9: Quieter, shorter, or one-sided day"><i></i>4+ Quiet</span>
          <span class="tl-dot" style="--c:var(--tier-dip)" title="Under 4: Very brief or tense day"><i></i>&lt;4 Low</span>
        </div>
      </div>
      <div class="stamp-tray" role="group" aria-label="Sticker stamp tray">
        <div class="stamp-tray-head">
          <span class="stamp-tray-lbl">Stamp days</span>
          ${stampCount ? `<span class="stamp-count">${stampCount} stamped</span>` : ''}
          ${activeStamp ? `<button type="button" class="stamp-mode-btn" data-pick-stamp="">Done</button>` : ''}
        </div>
        <div class="stamp-tray-scroll">
          ${DAY_STAMP_OPTIONS.map((em) => `<button type="button" class="stamp-pick ${activeStamp === em ? 'active' : ''}" data-pick-stamp="${em}" aria-label="Stamp with ${esc(STAMP_3D_MAP[em]?.label || em)}" title="${esc(STAMP_3D_MAP[em]?.label || em)}">${stamp3dHtml(em)}</button>`).join('')}
        </div>
      </div>
      <div class="cube-preview-bar" id="cube-preview-bar">
        <span>Tap or hover a day for score &amp; vibe</span>
        <span class="cube-preview-count">${filtered.length} days</span>
      </div>
      <div class="cube-wall">
        ${filtered.map((d) => {
          const pct = Math.max(8, Math.min(100, Math.round((Number(d.score) || 0) * 10)));
          const tier = scoreTier(d.score);
          const stamped = stamps[d.date] || '';
          return `
          <button type="button" class="heat-cube${stamped ? ' has-stamp' : ''}" data-tier="${tier}" data-date-cell="${d.date}" ${activeStamp ? '' : `data-jump="${d.date}"`} data-preview="${esc(`${d.date} · ${d.score}/10 · ${d.total} msgs · ${d.tone_tag}${d.matrices ? ` · Warmth ${d.matrices.warmth}${d.matrices.balance !== null ? ` · Bal ${d.matrices.balance}` : ''}` : ''}`)}">
            ${stamped ? `<span class="cube-stamp" aria-hidden="true">${stamp3dHtml(stamped, 'cube-stamp-img')}</span>` : ''}
            <span class="cube-top"><span class="cube-dot"></span><span class="cube-date">${d.date.slice(5)}</span></span>
            <span class="cube-score">${d.score}<small>/10</small></span>
            <span class="cube-meter"><i style="width:${pct}%"></i></span>
          </button>`;
        }).join('')}
      </div>
    </section>

    ${months.length > 1 ? `
      <div class="month-strip">
        <button type="button" class="month-pill ${state.monthFilter === 'all' ? 'active' : ''}" data-month="all"><strong>All months</strong><span>${allDays.length} days</span></button>
        ${months.map((m) => `<button type="button" class="month-pill ${state.monthFilter === m.ym ? 'active' : ''}" data-month="${m.ym}"><strong>${esc(m.label)}</strong><span>${m.count}d · avg ${m.avg}</span></button>`).join('')}
      </div>
    ` : ''}

    <div class="days-grid">
      ${filtered.slice(0, state.daysGridLimit || 60).map((d) => `
        <button type="button" class="mini-day" data-tier="${scoreTier(d.score)}" data-jump="${d.date}">
          <div class="day-head" style="margin-bottom:0">
            <span class="mono">${d.date}</span>
            ${scoreRingHtml(d.score)}
          </div>
          <div class="card-title" style="margin-top:10px;font-size:16px">${esc(d.tone_tag)}</div>
          <div class="mono" style="margin-top:4px">${d.total} ${d.total === 1 ? 'msg' : 'msgs'} · ${d.rhythm.late_pct}% late</div>
        </button>
      `).join('')}
    </div>
    ${filtered.length > (state.daysGridLimit || 60) ? `
      <div class="load-more-wrap">
        <button type="button" class="btn-primary" id="btn-load-more-days">Show next 60 days (${filtered.length - (state.daysGridLimit || 60)} left)</button>
      </div>
    ` : ''}
  `;
}

/* ---------- VIEW 4: WHAT ARE WE? (Consensual Theatrical Verdict Stage) ---------- */
function renderVerdict() {
  const s = hydrateArchive(state.skeleton, state.parsed?.messages || state.savedArchive?.messages || []);
  const baseV = s.verdict || {
    id: 'divorced-dads',
    title: 'Everyday Duo',
    themeId: state.baseTheme,
    themeLabel: 'Default',
    tagline: 'Consistent check-ins across the archive.',
    traits: [],
    evidence: [],
    caveat: 'Playful reading based on your chat.',
  };
  const vo = s.meta?.aiExtras?.verdict_override;
  const aiReceipts = Array.isArray(s.meta?.mirrorAiReport?.receipts)
    ? s.meta.mirrorAiReport.receipts.filter((r) => r?.quote).slice(0, 4).map((r) => ({
        date: r.date || '',
        quote: r.quote,
        note: r.note || r.label || '',
      }))
    : [];
  const voEvidence = Array.isArray(vo?.evidence) && vo.evidence.length ? vo.evidence : aiReceipts;
  const v = vo?.title ? {
    ...baseV,
    title: vo.title,
    emoji: vo.emoji || baseV.emoji,
    category: vo.category || baseV.category,
    tagline: vo.tagline || baseV.tagline,
    full_read: vo.full_read || '',
    unspoken_truth: vo.unspoken_truth || '',
    arc: Array.isArray(vo.arc) ? vo.arc : [],
    dynamic: vo.dynamic && typeof vo.dynamic === 'object' ? vo.dynamic : null,
    traits: Array.isArray(vo.traits) && vo.traits.length ? vo.traits : baseV.traits,
    evidence: voEvidence.length ? voEvidence : baseV.evidence,
    caveat: vo.caveat || baseV.caveat,
    customAi: Boolean(vo.customAi),
  } : (aiReceipts.length ? { ...baseV, evidence: aiReceipts } : baseV);

  const categoryLabels = { family: 'Family', friends: 'Friends', colleague: 'Colleague / Batchmate', work: 'Work & Study', romantic: 'Romantic', solo: 'Solo' };
  const catLabel = s.meta?.inferredLabel || categoryLabels[v.category] || 'Chat Match';

  if (state.verdictAnimating) {
    return `
      <div class="verdict-stage">
        <div class="verdict-roulette-card" role="status" aria-live="polite">
          ${verdictCornerStickersHtml(state.verdictSpinItem ? { id: state.verdictSpinItem.id, title: state.verdictSpinItem.label, emoji: state.verdictSpinItem.emoji } : null)}
          <div class="verdict-sparkle-field" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div>
          <div class="verdict-kicker" style="margin-bottom:14px">Reading your vibe…</div>
          <div class="roulette-wheel roulette-wheel-luxe">
            <span class="roulette-halo" aria-hidden="true"></span>
            <span class="roulette-core">${verdict3dHtml(state.verdictSpinItem?.id || 'locked', state.verdictSpinItem?.emoji || '🔮', 'roulette-3d-emoji')}</span>
          </div>
          <div class="roulette-title" id="roulette-text">${esc(state.verdictSpinItem.label)}</div>
          <p class="card-sub" id="roulette-sub" style="margin-top:8px">${esc(state.verdictLiveStatus || 'Reading your chats live & building a custom title…')}</p>
          <div class="roulette-bar"><div class="roulette-fill"></div></div>
        </div>
      </div>
    `;
  }

  if (!state.verdictRevealed) {
    return `
      <div class="verdict-stage">
        <div class="verdict-locked-card">
          ${verdictCornerStickersHtml({ id: 'locked', title: 'crystal ball mystery sparkles', emoji: '🔮' })}
          <div class="verdict-sparkle-field" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div>
          <div class="verdict-crest-wrap" aria-hidden="true">${verdict3dHtml('locked', '🔮', 'verdict-3d-emoji')}</div>
          <div class="mono" style="margin-bottom:8px">${esc(s.meta.youName)} &amp; ${esc(s.meta.partnerName)} · ${s.meta.dayCount} days</div>
          <h1 class="verdict-lock-title">Do you want to find out?</h1>
          <p class="verdict-lock-sub">Could be family, besties, study partners, or something romantic — we keep it hidden until you spin to see what your chat really says.</p>
          <button type="button" class="btn-primary btn-reveal-luxe" id="btn-reveal-verdict" style="padding:13px 30px;font-size:15px">Reveal verdict</button>
        </div>
      </div>
    `;
  }

  const themeActive = state.theme === v.themeId;
  const popCls = state.verdictJustRevealed ? ' reveal-pop' : '';
  return `
    <div class="verdict-stage">
      <div class="verdict-tilt-frame">
      <section class="verdict-poster-card${popCls}" id="verdict-poster-card">
        ${verdictCornerStickersHtml(v)}
        <div class="verdict-glare" aria-hidden="true"></div>
        <div class="verdict-foil" aria-hidden="true"></div>
        <div class="verdict-sparkle-field" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div>
        <div class="row-between" style="position:relative;z-index:1">
          <div class="row-gap">
            <span class="verdict-kicker">${esc(catLabel)}</span>
            <span class="verdict-kicker" style="opacity:.82">${esc(v.themeLabel)} vibe</span>
          </div>
          <div class="row-gap">
            <button type="button" class="btn-xs" id="btn-share-verdict-card">↗ Share Story</button>
            ${themeActive
              ? `<button type="button" class="btn-xs" id="btn-reset-base-theme">Back to ${esc(THEME_MAP[state.baseTheme]?.name || state.baseTheme)}</button>`
              : `<button type="button" class="btn-xs" id="btn-apply-verdict-theme">Apply ${esc(v.themeLabel)} theme</button>`}
            <button type="button" class="btn-xs" id="btn-reveal-verdict">Re-spin</button>
            <button type="button" class="btn-xs" id="btn-hide-verdict">Hide</button>
          </div>
        </div>

        <div class="verdict-hero-center">
          <div class="verdict-crest-wrap verdict-crest-lg" aria-hidden="true">${verdict3dHtml(v.id, v.emoji || '✨', 'verdict-3d-emoji verdict-3d-lg', v)}</div>
          <h1 class="verdict-title">${esc(v.title)}</h1>
          <p class="verdict-tagline">${esc(v.tagline)}</p>
          ${v.traits?.length ? `<div class="verdict-traits">${v.traits.map((t) => `<span class="verdict-trait">${esc(t)}</span>`).join('')}</div>` : ''}
        </div>

        ${v.unspoken_truth ? `
          <div class="verdict-quiet-truth">
            <span class="verdict-section-label">The quiet truth</span>
            <p class="verdict-quiet-text">“${esc(v.unspoken_truth)}”</p>
          </div>
        ` : ''}

        ${v.full_read ? `
          <div class="verdict-full-read">
            <span class="verdict-section-label">The whole chat in one read</span>
            ${String(v.full_read).split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).map((p) => `<p>${esc(p)}</p>`).join('')}
          </div>
        ` : ''}

        ${v.arc?.length ? `
          <div class="verdict-arc-wrap">
            <span class="verdict-section-label">How it moved</span>
            <div class="verdict-arc-grid">
              ${v.arc.map((step, idx) => `
                <article class="verdict-arc-card">
                  <div class="verdict-arc-head">
                    <span class="verdict-arc-step">${String(idx + 1).padStart(2, '0')} · ${esc(step.phase || 'Phase')}</span>
                    ${step.date ? `<button type="button" class="date-chip" data-jump="${esc(step.date)}">${esc(step.date)}</button>` : ''}
                  </div>
                  <p>${esc(step.text)}</p>
                </article>
              `).join('')}
            </div>
          </div>
        ` : ''}

        ${v.dynamic && (v.dynamic.effort || v.dynamic.pattern) ? `
          <div class="verdict-dynamic-grid">
            ${v.dynamic.effort ? `
              <article class="verdict-dyn-card">
                <span class="verdict-section-label">Who carries it</span>
                <p>${esc(v.dynamic.effort)}</p>
              </article>
            ` : ''}
            ${v.dynamic.pattern ? `
              <article class="verdict-dyn-card">
                <span class="verdict-section-label">The repeating loop</span>
                <p>${esc(v.dynamic.pattern)}</p>
              </article>
            ` : ''}
          </div>
        ` : ''}

        ${v.evidence?.length ? `
          <div style="position:relative;z-index:1;margin-top:16px">
            <div class="mono" style="margin-bottom:8px">Receipts from your whole chat</div>
            <div class="verdict-receipts">
              ${v.evidence.map((e, i) => `
                <div class="verdict-receipt">
                  <span class="receipt-idx">${String(i + 1).padStart(2, '0')}</span>
                  ${e.date ? `<button type="button" class="date-chip" data-jump="${esc(e.date)}">${esc(e.date)}</button>` : ''}
                  <span>“${esc(e.quote)}”${e.note ? `<small style="display:block;opacity:.68;margin-top:3px;font-size:12px">${esc(e.note)}</small>` : ''}</span>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}

        <div class="verdict-rubber-stamp${popCls ? ' slam' : ''}" aria-hidden="true">${esc(catLabel.toUpperCase())} ✓</div>
        <div class="row-between" style="position:relative;z-index:1;margin-top:22px;padding-top:14px;border-top:1px solid var(--border);gap:10px;flex-wrap:wrap">
          <span class="card-sub" style="font-size:12px">${esc(v.caveat)}</span>
          <div class="row-gap">
            <button type="button" class="btn-secondary" id="btn-dl-verdict" style="padding:7px 14px;font-size:12.5px">Save Card (PNG)</button>
            <button type="button" class="btn-primary" id="btn-goto-quiz" style="padding:7px 14px;font-size:12.5px">Try the Chat Quiz →</button>
          </div>
        </div>
      </section>
      </div>
    </div>
  `;
}

const QUIZ_TYPE_LABELS = {
  who_said: 'Who said it',
  finish_line: 'Finish the line',
  plot_twist: 'Plot twist',
  habit_check: 'Habit check',
  side_cast: 'Side cast',
  scenario: 'Hot take',
  'who-said-it': 'Who said it',
  'plot-twists': 'Plot twist',
  'habits-vibes': 'Habit check',
  'side-cast': 'Side cast',
  'unspoken-rules': 'Hot take',
};

/* ---------- VIEW 5: DEDICATED QUIZ & REFLECTION PAGE (Ishit!) ---------- */
function renderQuiz() {
  const s = hydrateArchive(state.skeleton, state.parsed?.messages || state.savedArchive?.messages || []);
  const rawMsgs = state.parsed?.messages || state.savedArchive?.messages || [];
  const baseQuiz = buildChatQuiz(s.days, s.story, s.psychStats, s.meta.youName, s.meta.partnerName, s.meta.mode, rawMsgs);
  const savedDeck = s.meta?.aiExtras?.quiz_deck || null;
  const rawAiQs = s.meta?.aiExtras?.quiz_questions?.length ? s.meta.aiExtras.quiz_questions : (s.meta?.aiExtras?.quiz_moments || []);
  const aiQms = rawAiQs
    .filter((qm) => qm && qm.prompt && Array.isArray(qm.options) && qm.options.length >= 2)
    .map((qm, i) => ({
      id: `ai-r${savedDeck?.round || 0}-q-${i}`,
      type: String(qm.type || ''),
      prompt: String(qm.prompt),
      options: qm.options.map(String),
      answer: typeof qm.answer === 'number' ? String(qm.options[qm.answer] ?? qm.options[0]) : String(qm.answer || qm.options[0]),
      fact: String(qm.fact || ''),
    }));
  const quiz = aiQms.length >= 4
    ? { ...baseQuiz, questions: aiQms.slice(0, 10), reflectionPrompt: s.meta?.aiExtras?.reflection_prompt || baseQuiz.reflectionPrompt }
    : aiQms.length
      ? { ...baseQuiz, questions: [...aiQms, ...baseQuiz.questions].slice(0, 10), reflectionPrompt: s.meta?.aiExtras?.reflection_prompt || baseQuiz.reflectionPrompt }
      : baseQuiz;
  const answeredCount = quiz.questions.filter((q) => state.quizAnswers[q.id]).length;
  const pct = Math.round((answeredCount / Math.max(1, quiz.questions.length)) * 100);
  const score = quiz.questions.filter((q) => state.quizAnswers[q.id] === q.answer).length;
  const vTitle = state.verdictRevealed && s.verdict?.title ? s.verdict.title : 'Unrevealed';
  const deckRound = savedDeck?.round || state.quizRound || 1;
  const deckInfo = savedDeck || { ...QUIZ_ROUND_DECKS[(Math.max(1, deckRound) - 1) % QUIZ_ROUND_DECKS.length], round: deckRound };
  const nextDeck = QUIZ_ROUND_DECKS[deckRound % QUIZ_ROUND_DECKS.length];
  const canShuffleLive = state.engine !== 'local' && Boolean(state.workerUrl || state.geminiKey || (typeof globalThis !== 'undefined' && (globalThis.LanguageModel || globalThis.ai?.languageModel)));
  const dealCls = state.quizJustShuffled ? ' is-dealing' : '';
  const summaryLines = [
    `Afterglow Chat Quiz · ${s.meta.youName} & ${s.meta.partnerName} (${s.meta.dayCount}d) · ${deckInfo.emoji} ${deckInfo.name}`,
    `Score: ${score}/${quiz.questions.length} · Verdict: ${vTitle}`,
    ...quiz.questions.map((q, idx) => `${idx + 1}. ${q.prompt} -> Picked: ${state.quizAnswers[q.id] || '—'} (Actual: ${q.answer})`),
  ].join('\n');

  const coachStarters = s.meta.mode === 'solo'
    ? [
        'Give me a gentle reflection prompt about my busiest week',
        'What habits repeat when I write late at night?',
        'Summarize my own energy shifts neutrally',
      ]
    : [
        `Give us a guided reflection prompt for ${s.meta.youName} & ${s.meta.partnerName}`,
        'What are 3 healthy conversation starters from our chat rhythm?',
        'Help us unpack a moment when pacing felt mismatched',
      ];

  return `
    <header class="quiz-page-head">
      ${themeMiniStickersHtml(2, 'ag-quiz-amb')}
      <div class="mono">${esc(s.meta.youName)} &amp; ${esc(s.meta.partnerName)} · Just for Fun</div>
      <h1 class="wrapped-title" style="font-size:clamp(28px,3.8vw,40px)">Chat Quiz &amp; Check-In</h1>
      <div class="quiz-deck-strip">
        <span class="quiz-deck-badge${state.quizJustShuffled ? ' is-pop' : ''}">
          <span class="quiz-deck-emo" aria-hidden="true">${esc(deckInfo.emoji || '🎲')}</span>
          <span>Round ${deckRound} · <strong>${esc(deckInfo.name || 'Chat Mix')}</strong></span>
        </span>
        <button type="button" class="quiz-shuffle-btn${state.quizBusy ? ' is-spinning' : ''}" id="btn-shuffle-quiz" ${state.quizBusy ? 'disabled' : ''} title="Deal a fresh themed set of questions from this chat">
          <span class="quiz-shuffle-ic" aria-hidden="true">↻</span>
          <span>${state.quizBusy ? 'Dealing…' : `New set: ${nextDeck.name}`}</span>
        </button>
      </div>
    </header>

    <div class="quiz-layout">
      <section class="quiz-deck-card${state.quizBusy ? ' is-shuffling' : ''}${dealCls}">
        <div class="row-between">
          <div>
            <div class="card-title">How well do you remember this chat?</div>
            <p class="card-sub">${esc(deckInfo.vibe || (s.meta.mode === 'solo' ? 'Test how well you recall your own notebook.' : `Play first, then send this summary to ${s.meta.partnerName} to compare!`))}</p>
          </div>
          <span class="mono quiz-counter${pct >= 100 ? ' is-done' : ''}">${answeredCount}/${quiz.questions.length}</span>
        </div>

        <div class="quiz-progress-track"><div class="quiz-progress-fill${pct >= 100 ? ' is-complete' : ''}" style="width:${pct}%"></div></div>

        ${state.quizBusy ? `
          <div class="quiz-shuffler" role="status" aria-live="polite">
            <div class="quiz-card-fan" aria-hidden="true">
              <span class="qf-card qf-1">${esc(nextDeck.emoji)}</span>
              <span class="qf-card qf-2">✨</span>
              <span class="qf-card qf-3">💬</span>
            </div>
            <div class="quiz-shuffler-title">Dealing fresh “${esc(nextDeck.name)}” questions…</div>
            <p class="card-sub">${canShuffleLive ? `Scanning ${esc(s.meta.youName)} &amp; ${esc(s.meta.partnerName)}’s chat for brand-new moments &amp; twists.` : 'Shuffling a fresh mix from your chat highlights.'}</p>
          </div>
        ` : `
        <div class="quiz-list${dealCls}">
          ${quiz.questions.map((q, idx) => {
            const picked = state.quizAnswers[q.id];
            const typeLbl = QUIZ_TYPE_LABELS[q.type] || '';
            const isRecentPick = state.quizLastPickId === q.id && !state.quizSubmitted;
            return `
              <div class="quiz-q${picked && !state.quizSubmitted ? ' is-answered' : ''}${isRecentPick ? ' is-just-picked' : ''}" style="--qi:${idx}">
                <div class="quiz-q-top">
                  <span class="quiz-q-num">${String(idx + 1).padStart(2, '0')}</span>
                  ${typeLbl ? `<span class="quiz-q-type">${esc(typeLbl)}</span>` : ''}
                </div>
                <div class="quiz-prompt">${esc(q.prompt)}</div>
                <div class="quiz-opts">
                  ${q.options.map((opt) => {
                    const isPicked = picked === opt;
                    const isRight = state.quizSubmitted && opt === q.answer;
                    const isWrong = state.quizSubmitted && isPicked && opt !== q.answer;
                    return `<button type="button" class="quiz-opt ${isPicked ? 'selected' : ''} ${isRight ? 'correct' : ''} ${isWrong ? 'wrong' : ''}" data-quiz-q="${esc(q.id)}" data-quiz-opt="${esc(opt)}" ${state.quizSubmitted ? 'disabled' : ''}>${esc(opt)}</button>`;
                  }).join('')}
                </div>
                ${state.quizSubmitted ? `<div class="quiz-fact">💡 ${esc(q.fact)}</div>` : ''}
              </div>
            `;
          }).join('')}
        </div>

        <div class="row-gap quiz-actions">
          ${!state.quizSubmitted
            ? `<button type="button" class="btn-primary quiz-submit-btn" id="btn-submit-quiz" ${answeredCount < quiz.questions.length ? 'disabled' : ''}>See my score</button>`
            : `<button type="button" class="btn-primary" id="btn-copy-quiz">📋 Copy summary for ${esc(s.meta.mode === 'solo' ? 'notes' : s.meta.partnerName)}</button><button type="button" class="btn-ghost quiz-retake-btn" id="btn-reset-quiz">↻ New questions (Retake)</button>`}
        </div>

        ${state.quizSubmitted ? `
          <div class="quiz-score-poster is-reveal">
            <div class="row-between">
              <div>
                <div class="mono">Your score · ${esc(deckInfo.name)}</div>
                <div class="quiz-score-big">${score} / ${quiz.questions.length} <span class="quiz-score-trophy" aria-hidden="true">${score === quiz.questions.length ? '🏆' : score >= Math.ceil(quiz.questions.length * 0.6) ? '🎉' : '✨'}</span></div>
              </div>
              <span class="verdict-kicker">${s.meta.mode === 'solo' ? 'Solo Recap' : `Send this to ${esc(s.meta.partnerName)}!`}</span>
            </div>
            <pre class="quiz-pre" id="quiz-summary-text">${esc(summaryLines)}</pre>
          </div>
        ` : ''}
        `}
      </section>

      <aside class="coach-card">
        <div class="row-between">
          <span class="verdict-kicker">Reflection Coach</span>
          <span style="font-size:28px" aria-hidden="true">🧭</span>
        </div>
        <h2 class="card-title" style="font-size:22px">${s.meta.mode === 'solo' ? 'Questions to think on' : 'Prompts to talk through'}</h2>
        <p class="card-sub" style="color:var(--text);opacity:.9">${esc(quiz.reflectionPrompt)}</p>
        <div class="coach-prompts">
          ${coachStarters.map((p) => `<button type="button" class="coach-chip" data-launch-coach="${esc(p)}">${esc(p)} →</button>`).join('')}
        </div>
        <button type="button" class="btn-primary" id="btn-launch-coach">Ask the Coach ↗</button>
        <div class="card-sub" style="font-size:11.5px"></div>
      </aside>
    </div>
  `;
}

function formatEditorialProse(text) {
  return esc(String(text || ''))
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*\n]+)\*/g, '<em>$1</em>')
    .replace(/`([^`\n]+)`/g, '$1');
}

function renderEditorialBlocks(blocks = []) {
  return (blocks || []).map((b) => {
    if (!b) return '';
    if (b.type === 'bubbles' && Array.isArray(b.items) && b.items.length) {
      return `<div class="br-bubbles">${b.items.map((it, idx) => {
        const prev = idx > 0 ? b.items[idx - 1] : null;
        const sameAsPrev = Boolean(prev && prev.isYou === it.isYou && prev.sender === it.sender);
        return `
        <div class="br-bub-row ${it.isYou ? 'is-out' : 'is-in'}${sameAsPrev ? ' is-grouped' : ''}">
          <div class="br-bub ${it.isYou ? 'is-out' : 'is-in'}">
            ${!it.isYou && it.sender && !sameAsPrev ? `<span class="br-bub-who">${esc(it.sender)}</span>` : ''}
            <span>${esc(it.text)}</span>
          </div>
        </div>`;
      }).join('')}</div>`;
    }
    return `<p class="br-prose">${formatEditorialProse(b.text)}</p>`;
  }).join('');
}

/* ---------- VIEW 6: BRANDON-STYLE CHAPTERED EDITORIAL REPORT + EMAIL/OTP ---------- */
function renderEditorialReportTab() {
  const rawMsgs = state.parsed?.messages || state.savedArchive?.messages || [];
  const s = hydrateArchive(state.skeleton, rawMsgs);
  const rep = s?.meta?.editorialReport;
  const activeMirror = s?.meta?.mirrorAiReport;
  const deep = state.cachedDeepReport || null;
  const busy = Boolean(state.editorialBusy);
  const statusMsg = state.editorialStatus || '';
  const pct = Math.max(0, Math.min(100, Number(state.editorialPct) || 0));
  const youLabel = rep?.readerYou || s?.meta?.youName || 'You';
  const partnerLabel = rep?.readerPartner || s?.meta?.partnerName || 'Partner';
  const totalWords = rep?.wordCount || ((rep?.intro_blocks || []).concat(...(rep?.chapters || []).map((c) => c.blocks || []))
    .filter((b) => b?.type === 'p' && b.text)
    .reduce((n, b) => n + String(b.text).trim().split(/\s+/).filter(Boolean).length, 0));
  const readMins = totalWords ? Math.max(1, Math.round(totalWords / 210)) : 0;

  const showQuiz = Boolean(state.reportQuizOpen || (!rep?.chapters?.length && !rep?.intro_blocks?.length));
  const curTone = s?.meta?.reportTone || 'direct';
  const curMode = (s?.meta?.modeOverride && s.meta.modeOverride !== 'auto') ? s.meta.modeOverride : (s?.meta?.mode || 'auto');
  const curCtx = s?.meta?.reportContext || '';

  if (showQuiz) {
    const hasExisting = Boolean(rep?.chapters?.length || rep?.intro_blocks?.length);
    const relChoices = [
      ['auto', 'Auto-detect'],
      ['romantic', 'Romantic / Ex'],
      ['friends', 'Friends'],
      ['colleague', 'Colleague / Batchmate'],
      ['family', 'Family'],
      ['work', 'Work / Study'],
    ];
    const toneChoices = [
      ['direct', 'Honest & direct'],
      ['warm', 'Warm & gentle'],
      ['funny', 'Funny & light'],
    ];
    return `
      <div class="br-report-page">
        <div class="br-gen-card br-quiz-card">
          <div class="br-chapter-badge" aria-hidden="true">${chapter3dStickerHtml('📝', 'report setup memo')}</div>
          <h1 class="br-hero-title" style="text-align:center;margin-bottom:8px">${hasExisting ? 'Customize & rewrite' : 'Quick report setup'}</h1>
          <p class="br-byline-sub" style="text-align:center;max-width:460px;margin:0 auto 24px">3 quick taps so your report reads the real story in simple, everyday English — zero fluff.</p>

          <div class="br-quiz-group">
            <div class="br-quiz-q">1. Who are <strong>you</strong> in this chat?</div>
            <div class="br-quiz-chips">
              <button type="button" class="br-q-chip is-active" data-rq-you="${esc(youLabel)}" data-rq-locked="1">${esc(youLabel)} (me)</button>
              ${partnerLabel && partnerLabel !== youLabel ? `<button type="button" class="br-q-chip" data-rq-you="${esc(partnerLabel)}" data-rq-swap="1">${esc(partnerLabel)} (swap)</button>` : ''}
            </div>
          </div>

          <div class="br-quiz-group">
            <div class="br-quiz-q">2. What kind of chat is this?</div>
            <div class="br-quiz-chips">
              ${relChoices.map(([id, lbl]) => `<button type="button" class="br-q-chip${curMode === id ? ' is-active' : ''}" data-rq-mode="${id}">${esc(lbl)}</button>`).join('')}
            </div>
            ${curMode === 'romantic' ? `
              <div class="br-quiz-subchips" role="group" aria-label="Distance or stage (optional)">
                <div class="br-quiz-sublbl">Distance / stage <span style="opacity:.58;font-weight:500">(optional — pick any that apply)</span></div>
                <div class="br-quiz-chips">
                  ${ROMANTIC_DETAIL_OPTIONS.map((d) => {
                    const on = normalizeRelDetails(s?.meta?.relationshipDetail).includes(d.id);
                    return `<button type="button" class="br-q-chip br-q-subchip${on ? ' is-active' : ''}" aria-pressed="${on}" data-rq-detail="${d.id}">${esc(d.label)}</button>`;
                  }).join('')}
                </div>
              </div>
            ` : ''}
          </div>

          <div class="br-quiz-group">
            <div class="br-quiz-q">3. How should the report sound?</div>
            <div class="br-quiz-chips">
              ${toneChoices.map(([id, lbl]) => `<button type="button" class="br-q-chip${curTone === id ? ' is-active' : ''}" data-rq-tone="${id}">${esc(lbl)}</button>`).join('')}
            </div>
          </div>

          <div class="br-quiz-group">
            <label class="br-quiz-q" for="br-rq-context">Anything extra the chat doesn’t show? <span style="opacity:.55;font-weight:500">(optional)</span></label>
            <input id="br-rq-context" class="br-q-input" type="text" maxlength="200" value="${esc(curCtx)}" placeholder="e.g. we moved to WhatsApp, exams week, older sister" />
          </div>

          <div class="rgb-cta-wrap" style="max-width:340px;margin:22px auto 0">
            <button type="button" class="rgb-cta-btn" id="btn-gen-editorial" ${busy ? 'disabled' : ''}>
              ${busy ? '<span class="rgb-cta-spinner" aria-hidden="true"></span>' : ''}
              <span>${busy ? 'Writing your report…' : 'Write my report →'}</span>
            </button>
          </div>
          ${hasExisting && !busy ? `<div style="text-align:center;margin-top:12px"><button type="button" class="br-regen-btn" id="btn-cancel-quiz">← Back to report</button></div>` : ''}
          ${busy || statusMsg ? `
            <div class="br-progress" role="status" aria-live="polite">
              ${busy ? `<div class="br-progress-bar"><i style="width:${Math.max(8, pct)}%"></i></div>` : ''}
              <p class="br-progress-txt">${esc(statusMsg || 'Reading your chat timeline…')}</p>
            </div>` : ''}
        </div>
      </div>`;
  }

  return `
    <article class="br-report-page">
      <header class="br-hero">
        <div class="br-perspective-row">
          <span class="br-pov-pill">For ${esc(youLabel)} · about ${esc(partnerLabel)}</span>
          ${readMins ? `<span class="br-meta-pill">${totalWords.toLocaleString()} words · ~${readMins} min read</span>` : ''}
        </div>
        <h1 class="br-hero-title">${esc(rep.title)}</h1>
        ${rep.tagline ? `<p class="br-hero-tagline">${esc(rep.tagline)}</p>` : ''}
        <div class="br-hero-actions">
          <button type="button" class="br-share-btn" id="btn-share-editorial">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>
            <span>Copy summary</span>
          </button>
          ${rep.incomplete ? `<button type="button" class="br-share-btn br-continue-btn" id="btn-continue-editorial" ${busy ? 'disabled' : ''}>${busy ? 'Writing…' : `Finish ${Math.max(1, (rep.outline?.length || 0) - rep.chapters.length)} remaining`}</button>` : ''}
          <button type="button" class="br-regen-btn" id="btn-open-quiz" ${busy ? 'disabled' : ''}>${busy ? 'Writing…' : 'Rewrite'}</button>
        </div>
        ${busy || (rep.incomplete && (rep.lastError || statusMsg)) ? `
          <div class="br-progress" role="status" aria-live="polite">
            ${busy ? `<div class="br-progress-bar"><i style="width:${Math.max(8, pct)}%"></i></div>` : ''}
            <p class="br-progress-txt">${esc(busy ? (statusMsg || 'Writing the next chapter…') : ((msg) => /valid json|unexpected token|syntaxerror|json\.parse|http \d+/i.test(msg) ? 'One chapter paused before finishing — tap Finish remaining to pick it right back up.' : msg)(statusMsg || rep.lastError || 'Some chapters paused — tap Finish remaining to pick up right where it stopped.'))}</p>
          </div>` : ''}
      </header>

      <section class="br-section br-intro">
        ${renderEditorialBlocks(rep.intro_blocks)}
      </section>

      ${(() => {
        const usedChStickers = new Set();
        return (rep.outline?.length ? rep.outline : rep.chapters).map((item, idx) => {
          const ch = rep.outline?.length
            ? (rep.chapters.find((c) => c.index === idx) || rep.chapters.find((c) => c.title === item.title))
            : item;
          if (ch) {
            return `
        <section class="br-chapter reveal-card">
          <div class="br-chapter-head">
            <div class="br-chapter-badge" aria-hidden="true">${chapter3dStickerHtml(ch.emoji || '✨', ch.title || '', usedChStickers, idx)}</div>
            <div class="br-chapter-kicker">Chapter ${idx + 1}${rep.outline?.length ? ` of ${rep.outline.length}` : ''}</div>
            <h2 class="br-chapter-title">${esc(ch.title)}</h2>
            <div class="br-ornament" aria-hidden="true"><span></span><i>◆</i><span></span></div>
          </div>
          <div class="br-chapter-body">
            ${renderEditorialBlocks(ch.blocks)}
          </div>
        </section>`;
          }
          return `
        <section class="br-chapter br-chapter-loading${busy ? ' is-writing' : ''}" aria-busy="${busy ? 'true' : 'false'}">
          <div class="br-chapter-head">
            <div class="br-chapter-badge" aria-hidden="true">${chapter3dStickerHtml(item.emoji || '⏳', item.title || '', usedChStickers, idx)}</div>
            <div class="br-chapter-kicker">Chapter ${idx + 1} of ${rep.outline.length}${busy ? ' · Writing…' : ' · Waiting'}</div>
            <h2 class="br-chapter-title">${esc(item.title)}</h2>
            <p class="br-chapter-sub">${esc(busy ? 'Connecting the real moments and quotes for this chapter…' : (item.thesis || 'Tap Finish remaining above to write this chapter.'))}</p>
          </div>
          ${busy ? '<div class="br-skel-lines" aria-hidden="true"><i></i><i></i><i class="short"></i></div>' : ''}
        </section>`;
        }).join('');
      })()}

      ${renderEmailReportSection(s, activeMirror, deep)}
    </article>
  `;
}

/* ---------- VIEW 6 (LEGACY ORACLE DRAWER STILL LIVES IN MUSE) ---------- */
function renderOracle() {
  return renderEditorialReportTab();
}

/* ---------- Event Binding ---------- */
function bindDashboardEvents() {
  // Track the light inside each Story tile without moving its hit area.
  if (window.matchMedia?.('(hover: hover) and (pointer: fine)').matches &&
      !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    appEl.querySelectorAll('.wrapped-stat').forEach(tile => {
      tile.addEventListener('pointermove', e => {
        if (e.pointerType === 'touch') return;
        const r = tile.getBoundingClientRect();
        if (!r.width || !r.height) return;
        tile.style.setProperty('--tile-x', `${(e.clientX - r.left) / r.width * 100}%`);
        tile.style.setProperty('--tile-y', `${(e.clientY - r.top) / r.height * 100}%`);
      }, { passive: true });
      tile.addEventListener('pointerleave', () => {
        tile.style.removeProperty('--tile-x');
        tile.style.removeProperty('--tile-y');
      });
    });
  }
  if (state.tab === 'timeline' && !state.localCapabilities && !state.localChecking) checkLocalCapabilities();
  const localPanel = appEl.querySelector('.local-reading-panel');
  if (localPanel) localPanel.ontoggle = () => {
    if (localPanel.isConnected) state.localPanelOpen = localPanel.open;
  };
  appEl.querySelectorAll('[data-local-run]').forEach(btn => { btn.onclick = () => startLocalReading(btn.dataset.localRun); });
  appEl.querySelectorAll('[data-local-day]').forEach(btn => { btn.onclick = () => startLocalReading(btn.dataset.localDay); });
  appEl.querySelectorAll('[data-local-stop]').forEach(btn => { btn.onclick = () => state.localReadingAbort?.abort(); });
  appEl.querySelectorAll('[data-local-check]').forEach(btn => { btn.onclick = checkLocalCapabilities; });
  const providerSelect = document.getElementById('local-reading-provider');
  if (providerSelect) providerSelect.onchange = () => { state.localReadingProvider = providerSelect.value; render(); };
  const inpSearch = document.getElementById('inp-search');
  if (inpSearch) inpSearch.oninput = (e) => {
    const pos = e.target.selectionStart;
    state.search = e.target.value;
    state.timelineLimit = 25;
    render();
    const el = document.getElementById('inp-search');
    if (el) { el.focus(); el.setSelectionRange(pos, pos); }
  };

  // One frame per pointer update, with no tile transforms or layout changes.
  const cubeWall = appEl.querySelector('.cube-wall');
  if (cubeWall && window.matchMedia?.('(hover: hover) and (pointer: fine)').matches &&
      !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    let raf = 0, latest = null, active = null;
    cubeWall.addEventListener('pointermove', e => {
      const tile = e.target.closest('.heat-cube');
      if (!tile) return;
      latest = { tile, x: e.clientX, y: e.clientY };
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        if (!latest?.tile.isConnected) return;
        if (active && active !== latest.tile) active.classList.remove('glass-active');
        active = latest.tile;
        const r = active.getBoundingClientRect();
        active.style.setProperty('--gx', `${(latest.x - r.left) / r.width * 100}%`);
        active.style.setProperty('--gy', `${(latest.y - r.top) / r.height * 100}%`);
        active.classList.add('glass-active');
      });
    }, { passive: true });
    cubeWall.addEventListener('pointerout', e => {
      if (active && !active.contains(e.relatedTarget)) {
        active.classList.remove('glass-active');
        active = null;
        latest = null;
      }
    });
    cubeWall.addEventListener('pointerleave', () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0; latest = null;
      active?.classList.remove('glass-active'); active = null;
    });
  }

  // Cube wall live hover preview bar
  const cubePreviewBar = document.getElementById('cube-preview-bar');
  if (cubePreviewBar) {
    const baseHtml = cubePreviewBar.innerHTML;
    appEl.querySelectorAll('.heat-cube[data-preview]').forEach((c) => {
      c.onmouseenter = () => { cubePreviewBar.textContent = c.dataset.preview; };
      c.onmouseleave = () => { if (document.activeElement !== c) cubePreviewBar.innerHTML = baseHtml; };
      c.onfocus = () => { cubePreviewBar.textContent = c.dataset.preview; };
      c.onblur = () => { cubePreviewBar.innerHTML = baseHtml; };
    });
  }

  const pickSurpriseCandidates = (skel, rawMsgs = []) => {
    const days = (skel?.days || []).filter((d) => d && d.total > 0);
    if (!days.length) return [];
    const avgTotal = days.reduce((acc, d) => acc + (d.total || 0), 0) / days.length;
    const dayMs = (ds) => Date.parse(`${ds}T00:00:00Z`) || 0;
    const byDate = new Map();
    for (const m of rawMsgs) {
      if (!m?.text || m.isMediaOnly) continue;
      if (/^https?:\/\//i.test(m.text.trim()) || m.text.trim().length < 14 || m.text.trim().length > 130) continue;
      if (!byDate.has(m.date)) byDate.set(m.date, []);
      byDate.get(m.date).push(m);
    }
    const sampleQuote = (d) => {
      const msgs = byDate.get(d.date) || [];
      const rich = msgs.filter((m) => /\?|!|laugh|miss|sorry|love|remember|never|always|wait|crazy|wild|wtf|bro|yaar|feel|scared|proud|happy/i.test(m.text));
      const pool = rich.length ? rich : msgs;
      if (pool.length) return pool[Math.floor(pool.length / 2)].text.replace(/\s+/g, ' ').trim();
      const firstMoment = Array.isArray(d.moments) ? d.moments.find((x) => typeof x === 'string' && x.length > 12) : '';
      return firstMoment ? firstMoment.slice(0, 120) : '';
    };
    const scored = days.map((d, i) => {
      const gap = i > 0 ? Math.max(0, Math.round((dayMs(d.date) - dayMs(days[i - 1].date)) / 86400000) - 1) : 0;
      const swing = i > 0 ? Math.abs((Number(d.score) || 0) - (Number(days[i - 1].score) || 0)) : 0;
      const latePct = Number(d.rhythm?.late_pct || 0);
      const hasPhotos = (d.photos || []).length > 0;
      let kind = 'Hidden gem';
      let weight = (Number(d.score) || 0) * 0.55 + Math.min(4, d.total / Math.max(10, avgTotal)) * 1.4 + (hasPhotos ? 1.8 : 0);
      if (gap >= 2) { kind = 'Comeback day'; weight += Math.min(6, gap * 0.85); }
      else if (swing >= 2.1) { kind = (Number(d.score) > Number(days[i - 1].score)) ? 'Mood turnaround' : 'Plot twist'; weight += swing * 1.6; }
      else if (latePct >= 28 && d.total >= 6) { kind = 'Late-night peak'; weight += (latePct / 20) + 1.4; }
      else if (d.total >= avgTotal * 1.55 && d.total >= 12) { kind = 'Biggest burst'; weight += 3.1; }
      else if (Number(d.score) >= 8.2) { kind = 'Standout high'; weight += 2.2; }
      return { day: d, kind, gap, swing: Number(swing.toFixed(1)), latePct, weight, quote: sampleQuote(d) };
    });
    const unseen = scored.filter((c) => !state.seenSurpriseDates.includes(c.day.date));
    const pool = unseen.length >= 2 ? unseen : scored;
    if (unseen.length < 2) state.seenSurpriseDates = [];
    pool.sort((a, b) => b.weight - a.weight);
    const chosen = [];
    const usedKinds = new Set();
    for (const c of pool) {
      if (chosen.length >= 6) break;
      if (!usedKinds.has(c.kind) || chosen.length >= 4) {
        chosen.push(c);
        usedKinds.add(c.kind);
      }
    }
    return chosen;
  };

  const buildLocalSurpriseCopy = (c, meta) => {
    const d = c.day;
    const tone = d.aiEnriched ? d.tone_tag : (d.scenes?.[0]?.title || d.tone_tag || 'Unexpected turn');
    const reasonMap = {
      'Comeback day': `After ${c.gap} quiet day${c.gap === 1 ? '' : 's'}, the chat came right back to life with ${d.total} messages.`,
      'Mood turnaround': `A ${c.swing}-point lift in energy compared with the day right before it.`,
      'Plot twist': `The vibe shifted by ${c.swing} points from the previous day — worth revisiting how it turned.`,
      'Late-night peak': `${c.latePct}% of the ${d.total} messages landed late at night.`,
      'Biggest burst': `${d.total} messages flew back and forth — one of the heaviest stretches between ${meta.youName} and ${meta.partnerName}.`,
      'Standout high': `Rated ${d.score}/10 across ${d.total} messages — one of the warmest moments in the archive.`,
      'Hidden gem': `${d.total} messages of unhurried back-and-forth that is easy to miss in a quick scroll.`,
    };
    return {
      date: d.date,
      kicker: `Hidden gem · ${c.kind}`,
      headline: tone,
      reason: reasonMap[c.kind] || `${d.total} messages scored ${d.score}/10.`,
      quote: c.quote || '',
      score: d.score,
      total: d.total,
      source: 'local',
    };
  };

  const triggerSurpriseDay = async () => {
    const s = state.skeleton;
    const days = s?.days || [];
    if (!days.length || state.surpriseBusy) return;
    const rawMsgs = state.parsed?.messages || state.savedArchive?.messages || [];
    const candidates = pickSurpriseCandidates(s, rawMsgs);
    if (!candidates.length) return;
    const aiReady = state.engine !== 'local' && Boolean(state.workerUrl || state.geminiKey || (typeof globalThis !== 'undefined' && (globalThis.LanguageModel || globalThis.ai?.languageModel)));
    let pick = buildLocalSurpriseCopy(candidates[0], s.meta || {});
    if (aiReady) {
      state.surpriseBusy = true;
      render();
      try {
        const digest = candidates.map((c) => ({
          date: c.day.date,
          kind: c.kind,
          score: c.day.score,
          messages: c.day.total,
          latePct: c.latePct,
          gapDaysBefore: c.gap,
          scoreSwing: c.swing,
          title: c.day.scenes?.[0]?.title || c.day.tone_tag || '',
          reading: String(c.day.reading || '').slice(0, 140),
          quote: c.quote.slice(0, 110),
        }));
        const prompt = [
          `Pick the single most genuinely surprising, memorable, or plot-twist day from this chat between ${s.meta?.youName || 'Person A'} and ${s.meta?.partnerName || 'Person B'}.`,
          'Only pick a date present in the candidates list. Never invent facts, quotes, or dates.',
          'Return strict JSON only with keys:',
          '{"date":"YYYY-MM-DD","kicker":"2-3 words e.g. Plot twist","headline":"4-8 word intriguing spoiler-free title","reason":"one crisp sentence why revisiting this day will surprise them","quote":"exact quote copied from that candidate or empty string"}',
          'Candidates:',
          JSON.stringify(digest),
        ].join('\n');
        const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 4500));
        const res = await Promise.race([
          runPrompt(prompt, { engine: state.engine, workerUrl: state.workerUrl, geminiKey: state.geminiKey, jsonMode: true, maxOutputTokens: 280 }),
          timeout,
        ]);
        const parsed = extractJson(typeof res === 'string' ? res : (res?.text || ''));
        const matched = candidates.find((c) => c.day.date === parsed?.date);
        if (matched && parsed?.headline && parsed?.reason) {
          pick = {
            date: matched.day.date,
            kicker: `${String(parsed.kicker || matched.kind).slice(0, 26)}`,
            headline: String(parsed.headline).slice(0, 84),
            reason: String(parsed.reason).slice(0, 200),
            quote: (parsed.quote && matched.quote && matched.quote.toLowerCase().includes(String(parsed.quote).toLowerCase().slice(0, 14))) ? matched.quote : matched.quote,
            score: matched.day.score,
            total: matched.day.total,
            source: 'ai',
          };
        }
      } catch {
        // Silent instant fallback to grounded local candidate
      } finally {
        state.surpriseBusy = false;
      }
    }
    if (!state.seenSurpriseDates.includes(pick.date)) state.seenSurpriseDates.push(pick.date);
    state.surprisePick = pick;
    render();
  };

  appEl.querySelector('[data-mobile-surprise]')?.addEventListener('click', () => triggerSurpriseDay());
  document.getElementById('ripcord-btn')?.addEventListener('click', () => triggerSurpriseDay());
  document.getElementById('btn-surprise-again')?.addEventListener('click', () => triggerSurpriseDay());
  document.getElementById('btn-surprise-close')?.addEventListener('click', () => { state.surprisePick = null; render(); });

  appEl.querySelectorAll('[data-set-pfp]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const name = btn.dataset.setPfp;
      if (!name || !state.skeleton?.meta) return;
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = 'image/*';
      inp.onchange = async () => {
        const file = inp.files?.[0];
        if (!file) return;
        try {
          const dataUrl = await cropAvatarFile(file);
          state.skeleton.meta.avatars = { ...(state.skeleton.meta.avatars || {}), [name]: dataUrl };
          saveArchive(state.skeleton, state.parsed?.messages || [], state.parsed?.mediaIndex).catch(() => {});
          render();
        } catch (err) {
          alert(err?.message || 'Could not load that image.');
        }
      };
      inp.click();
    });
  });

  document.getElementById('btn-goto-story')?.addEventListener('click', () => { state.tab = 'story'; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
  document.getElementById('btn-goto-verdict')?.addEventListener('click', () => { state.tab = 'verdict'; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
  document.getElementById('btn-goto-quiz')?.addEventListener('click', () => { state.tab = 'quiz'; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
  document.getElementById('btn-load-more')?.addEventListener('click', () => { state.timelineLimit += 25; render(); });
  document.getElementById('btn-scroll-top')?.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

  const modeCache = state._modeCache || (state._modeCache = new Map());
  const scheduleBgSave = () => {
    clearTimeout(state._bgSaveTimer);
    state._bgSaveTimer = setTimeout(() => {
      saveArchive(state.skeleton, state.parsed?.messages || [], state.parsed?.mediaIndex).catch(() => {});
    }, 450);
  };
  const reanalyzeNow = async (mode = state.modeOverride, partnerFilter = state.partnerFilter) => {
    state.localReadingAbort?.abort();
    state.modeOverride = mode;
    state.partnerFilter = partnerFilter;

    // 1. Instant optimistic pill feedback (<1ms, zero waiting for worker or IndexedDB)
    appEl.querySelectorAll('[data-mode]').forEach((el) => {
      el.classList.toggle('active', el.dataset.mode === mode);
    });
    appEl.querySelectorAll('[data-partner]').forEach((el) => {
      el.classList.toggle('active', el.dataset.partner === partnerFilter);
    });

    const meta = state.skeleton?.meta || {};
    const msgCount = state.parsed?.messages?.length || meta.messageCount || 0;
    const cacheKey = `${meta.startDate || ''}|${meta.endDate || ''}|${msgCount}|${meta.youName || ''}|${meta.partnerName || ''}|${mode}|${partnerFilter}|${JSON.stringify(state.phraseOverrides || {})}`;
    const seq = (state._reanalyzeSeq = (state._reanalyzeSeq || 0) + 1);

    if (modeCache.has(cacheKey)) {
      state.skeleton = modeCache.get(cacheKey);
      render();
      scheduleBgSave();
      return;
    }

    const rawMessages = await ensureMessagesLoaded();
    if (seq !== state._reanalyzeSeq) return;
    if (rawMessages.length) {
      const next = await runWorkerBuild({
        messages: rawMessages,
        youName: meta.youName,
        partnerName: meta.partnerName,
        modeOverride: mode,
        partnerFilter,
        phraseOverrides: state.phraseOverrides,
      });
      if (seq !== state._reanalyzeSeq) return;
      if (meta.avatars && next?.meta) next.meta.avatars = meta.avatars;
      if (meta.reportFocus && next?.meta) next.meta.reportFocus = meta.reportFocus;
      if (meta.reportLang && next?.meta) next.meta.reportLang = meta.reportLang;
      if (meta.mirrorContext && next?.meta) next.meta.mirrorContext = meta.mirrorContext;
      if (meta.mirrorAiReport && next?.meta) next.meta.mirrorAiReport = meta.mirrorAiReport;
      if (meta.aiExtras && next?.meta) next.meta.aiExtras = meta.aiExtras;
      if (meta.inferredLabel && next?.meta) next.meta.inferredLabel = meta.inferredLabel;
      if (meta.editorialReport && next?.meta) next.meta.editorialReport = meta.editorialReport;
      state.skeleton = next;
    } else {
      const res = buildArchivePsychology(state.skeleton.days, [], meta.youName, meta.partnerName, mode === 'auto' ? 'friends' : mode, [], state.phraseOverrides);
      state.skeleton.meta.mode = res.mode;
      state.skeleton.meta.modeOverride = mode;
      state.skeleton.psychology = res.cards;
      state.skeleton.discoveredPatterns = res.discovered;
      state.skeleton.psychStats = res.stats;
      state.skeleton.verdict = res.verdict;
    }
    if (modeCache.size >= 10) modeCache.delete(modeCache.keys().next().value);
    modeCache.set(cacheKey, state.skeleton);
    render();
    scheduleBgSave();
  };

  appEl.querySelectorAll('[data-mode]').forEach((btn) => { btn.onclick = () => reanalyzeNow(btn.dataset.mode, state.partnerFilter); });
  appEl.querySelectorAll('[data-partner]').forEach((btn) => { btn.onclick = () => reanalyzeNow(state.modeOverride, btn.dataset.partner); });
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
  appEl.querySelectorAll('[data-month]').forEach((btn) => { btn.onclick = () => { state.monthFilter = btn.dataset.month; state.daysGridLimit = 60; render(); }; });
  document.getElementById('btn-load-more-days')?.addEventListener('click', () => { state.daysGridLimit = (state.daysGridLimit || 60) + 60; render(); });

  const executeAiPolish = async (useLocalFallback = false) => {
    state.pendingAiAction = null;
    if (useLocalFallback) {
      state.aiStatus = 'Kept quick preview mode active.';
      render();
      return;
    }
    state.aiAbort = new AbortController();
    state.aiBusy = true;
    state.aiPct = 5;
    state.aiStatus = 'Sending batch summaries...';
    render();
    try {
      const rawMsgs = await ensureMessagesLoaded();
      if (isInstagramPlaceholder(state.skeleton?.meta?.partnerName) || isInstagramPlaceholder(state.skeleton?.meta?.youName)) {
        state.aiStatus = 'Finding the real name behind "Instagram user"…';
        state.aiPct = 4;
        render();
        const found = await inferMissingNamesWithAI(state.skeleton, rawMsgs, {
          engine: state.engine,
          workerUrl: state.workerUrl,
          geminiKey: state.geminiKey,
          signal: state.aiAbort.signal,
        });
        if (found?.newName) {
          const oldName = found.oldName;
          const newName = found.newName;
          if (found.role === 'partner') state.skeleton.meta.partnerName = newName;
          else state.skeleton.meta.youName = newName;
          for (const m of rawMsgs) {
            if (m && m.sender === oldName) m.sender = newName;
          }
          for (const d of state.skeleton.days || []) {
            if (typeof d.digest === 'string') d.digest = d.digest.replaceAll(oldName, newName);
            if (typeof d.reading === 'string') d.reading = d.reading.replaceAll(oldName, newName);
            if (typeof d.you_text === 'string') d.you_text = d.you_text.replaceAll(oldName, newName);
            if (typeof d.partner_text === 'string') d.partner_text = d.partner_text.replaceAll(oldName, newName);
          }
          if (Array.isArray(state.skeleton.story?.speakers)) {
            for (const sp of state.skeleton.story.speakers) {
              if (sp.name === oldName) sp.name = newName;
            }
          }
          await saveArchive(state.skeleton, rawMsgs, state.parsed?.mediaIndex);
          showToast(`Found real name: "${oldName}" → ${newName}`);
        }
      }
      await generateAfterglowAI(state.skeleton, {
        engine: state.engine,
        workerUrl: state.workerUrl,
        geminiKey: state.geminiKey,
        signal: state.aiAbort.signal,
        messages: rawMsgs,
        batchSize: 3,
        onProgress: (msg, pct) => {
          state.aiStatus = msg;
          state.aiPct = pct;
          const card = appEl.querySelector('.ag-lens-card.ag-op-card.is-compact');
          if (card) {
            const subEl = card.querySelector('.ed-scan-sub');
            if (subEl) subEl.textContent = msg || 'Writing richer stories…';
            const pctNum = Number(pct) || 0;
            const bar = card.querySelector('.ag-op-bar');
            if (bar && pctNum > 0) bar.style.transform = `scaleX(${Math.max(0.06, Math.min(1, pctNum / 100))})`;
            const footRight = card.querySelector('.ed-scan-foot span:last-child');
            if (footRight) footRight.textContent = pctNum > 0 ? `${Math.round(pctNum)}% complete` : 'Scanning exchanges…';
            return;
          }
          render();
        },
        onCheckpoint: (skel) => saveArchiveSkeleton(skel),
      });
      state.aiStatus = 'Summaries ready.';
    } catch (err) {
      state.aiStatus = err.name === 'AbortError' ? 'Reading cancelled.' : err.message;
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
      state.aiStatus = 'Choose a reading option below.';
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
  document.getElementById('btn-cancel-ai')?.addEventListener('click', () => state.aiAbort?.abort());
  bindConsentButtons(appEl, '', executeAiPolish);

  // The Mirror Report interactive bindings (3 free voices, off-chat context, free AI / copy-paste)
  appEl.querySelectorAll('[data-mirror-voice]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.mirrorVoice = btn.dataset.mirrorVoice || 'mirror';
      render();
    });
  });
  document.getElementById('btn-mirror-context-toggle')?.addEventListener('click', () => {
    state.mirrorContextOpen = !state.mirrorContextOpen;
    render();
  });
  document.getElementById('btn-mirror-context-save')?.addEventListener('click', async () => {
    const val = (document.getElementById('txt-mirror-context')?.value || '').trim().slice(0, 1200);
    if (state.skeleton?.meta) state.skeleton.meta.mirrorContext = val;
    state.cachedReportKey = '';
    state.cachedMirrorReport = null;
    state.mirrorStatus = val ? 'Off-chat context saved — Mirror Report refreshed.' : 'Context cleared.';
    render();
    try { await saveArchive(state.skeleton, state.parsed?.messages || [], state.parsed?.mediaIndex); } catch {}
    showToast(val ? 'Off-chat context saved.' : 'Context cleared.');
  });
  document.getElementById('btn-mirror-context-clear')?.addEventListener('click', async () => {
    if (state.skeleton?.meta) delete state.skeleton.meta.mirrorContext;
    state.cachedReportKey = '';
    state.cachedMirrorReport = null;
    state.mirrorStatus = 'Off-chat context cleared.';
    render();
    try { await saveArchive(state.skeleton, state.parsed?.messages || [], state.parsed?.mediaIndex); } catch {}
  });

  // Full scrollable Conversation Context modal controller
  const getLiveMessages = () => state.parsed?.messages || state.savedArchive?.messages || [];
  const contextModal = window.__agContextModal || (window.__agContextModal = buildContextModalController({
    getMessages: getLiveMessages,
    getMeta: () => state.skeleton?.meta || {},
    esc,
  }));

  async function openFullContext(opts) {
    if (!getLiveMessages().length && (state.parsed?.ensureAllLoaded || state.savedArchive?.ensureAllLoaded)) {
      try { await ensureMessagesLoaded(); } catch {}
    }
    contextModal.open(opts);
  }

  // Deep report evidence chips -> full scrollable context modal
  appEl.querySelectorAll('[data-cv-text]').forEach((btn) => {
    btn.onclick = () => openFullContext({
      date: btn.dataset.cvDate || '',
      time: btn.dataset.cvTime || '',
      sender: btn.dataset.cvSender || '',
      text: btn.dataset.cvText || '',
    });
  });

  async function toggleInlineMobileContext(drawerEl, triggerBtn, opts, key) {
    if (!drawerEl) { openFullContext(opts); return; }
    const sameOpen = !drawerEl.classList.contains('hidden') && drawerEl.dataset.key === key;
    if (sameOpen) {
      drawerEl.classList.add('hidden');
      drawerEl.innerHTML = '';
      drawerEl.dataset.key = '';
      triggerBtn.classList.remove('open');
      triggerBtn.setAttribute('aria-expanded', 'false');
      return;
    }
    const dayEntry = triggerBtn.closest('.day-entry');
    if (dayEntry) {
      dayEntry.querySelectorAll('.q-chip.open, .moment-btn.open').forEach((el) => {
        el.classList.remove('open');
        el.setAttribute('aria-expanded', 'false');
      });
      dayEntry.querySelectorAll('.ctx-drawer.is-mobile-inline').forEach((el) => {
        if (el !== drawerEl) { el.classList.add('hidden'); el.innerHTML = ''; el.dataset.key = ''; }
      });
    }
    if (!getLiveMessages().length && (state.parsed?.ensureAllLoaded || state.savedArchive?.ensureAllLoaded)) {
      try { await ensureMessagesLoaded(); } catch {}
    }
    const messages = getLiveMessages();
    const youName = state.skeleton?.meta?.youName || '';
    const partnerName = state.skeleton?.meta?.partnerName || '';
    let items = [];
    if (messages.length) {
      const anchorIdx = findAnchorMessageIndex(messages, opts);
      if (anchorIdx >= 0) {
        items = sliceContextWindow(messages, anchorIdx, 8, 8).items;
      }
    }
    if (!items.length && Array.isArray(opts.fallbackMsgs) && opts.fallbackMsgs.length) {
      items = opts.fallbackMsgs;
    }
    if (!items.length) {
      openFullContext(opts);
      return;
    }
    drawerEl.classList.add('is-mobile-inline');
    drawerEl.dataset.key = key;
    drawerEl.innerHTML = renderInlineCtxDrawerHtml(items, youName, partnerName);
    drawerEl.classList.remove('hidden');
    triggerBtn.classList.add('open');
    triggerBtn.setAttribute('aria-expanded', 'true');
    const expandBtn = drawerEl.querySelector('.m-ctx-expand');
    if (expandBtn) expandBtn.onclick = () => openFullContext(opts);
    drawerEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  // Quote & Moment chips -> inline drawer on mobile (<= 640px), full scrollable context modal on desktop
  appEl.querySelectorAll('.q-chip').forEach((btn) => {
    btn.onclick = () => {
      const d = state.skeleton.days.find((x) => x.date === btn.dataset.qdate);
      const qkey = btn.dataset.qkey || '';
      const ctxKey = d ? Object.keys(d.contexts || {}).find((k) => k === qkey || k.includes(qkey.slice(0, 24))) : null;
      const fallbackMsgs = ctxKey ? (d.contexts[ctxKey] || []) : [];
      const opts = {
        date: btn.dataset.qdate || '',
        time: btn.dataset.qtime || '',
        sender: btn.dataset.qsender || '',
        text: qkey,
        fallbackMsgs,
      };
      if (isMobileViewport()) {
        const drawerEl = btn.closest('.day-entry')?.querySelector(`#qctx-${CSS.escape(btn.dataset.qdate || '')}`);
        toggleInlineMobileContext(drawerEl, btn, opts, `q:${qkey}`);
      } else {
        openFullContext(opts);
      }
    };
  });

  appEl.querySelectorAll('.moment-btn').forEach((btn) => {
    btn.onclick = () => {
      const d = state.skeleton.days.find((x) => x.date === btn.dataset.date);
      const label = d?.moments[Number(btn.dataset.idx)];
      if (!d || !label) return;
      const opts = {
        date: btn.dataset.date || '',
        label,
        fallbackMsgs: d.contexts[label] || [],
      };
      if (isMobileViewport()) {
        const drawerEl = btn.parentElement?.querySelector(`#ctx-${CSS.escape(btn.dataset.date || '')}-${CSS.escape(btn.dataset.idx || '')}`);
        toggleInlineMobileContext(drawerEl, btn, opts, `m:${btn.dataset.idx}`);
      } else {
        openFullContext(opts);
      }
    };
  });

  appEl.querySelectorAll('[data-jump]').forEach((el) => { el.onclick = () => jumpToDate(el.dataset.jump); });
  appEl.querySelectorAll('[data-range]').forEach((btn) => { btn.onclick = () => { state.graphRange = btn.dataset.range; render(); }; });
  appEl.querySelectorAll('[data-mood]').forEach((btn) => { btn.onclick = () => { state.moodFilter = btn.dataset.mood; state.timelineLimit = 25; render(); }; });

  const hourReadout = document.getElementById('hour-readout');
  if (hourReadout) {
    const baseText = hourReadout.textContent;
    const hourlyChart = hourReadout.closest('.card')?.querySelector('.hourly-chart');
    if (hourlyChart) {
      hourlyChart.onpointerleave = () => {
        if (hourReadout.textContent !== baseText) hourReadout.textContent = baseText;
      };
    }
    appEl.querySelectorAll('.hour-col[data-hour]').forEach((col) => {
      col.onpointerenter = () => {
        const next = col.dataset.hour;
        if (hourReadout.textContent !== next) hourReadout.textContent = next;
      };
    });
  }

  // Verdict reveal: real-time AI processing right during the roulette spin (builds custom title if none fits!)
  document.getElementById('btn-reveal-verdict')?.addEventListener('click', () => {
    if (state.verdictAnimating) return;
    cancelVerdictEffects();
    const rawMsgs = state.parsed?.messages || state.savedArchive?.messages || [];
    const canRunLiveAi = Boolean(
      rawMsgs.length >= 4
      && state.engine !== 'local'
      && (state.workerUrl || state.geminiKey),
    );
    const finishReveal = () => {
      state.verdictAnimating = false;
      state.verdictRevealed = true;
      state.verdictJustRevealed = true;
      state.verdictLiveStatus = '';
      const v = state.skeleton?.verdict;
      if (v?.themeId) setTheme(v.themeId, { persistBase: false });
      render();
      window.scrollTo({ top: 0, behavior: 'auto' });
      spawnSparklers(appEl.querySelector('.verdict-crest-lg') || appEl.querySelector('.verdict-poster-card'));
      verdictPopTimer = setTimeout(() => { state.verdictJustRevealed = false; }, 1150);
    };

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced && !canRunLiveAi) {
      state.verdictAnimating = false;
      state.verdictRevealed = true;
      state.verdictJustRevealed = false;
      const v = state.skeleton?.verdict;
      if (v?.themeId) setTheme(v.themeId, { persistBase: false });
      render();
      return;
    }

    state.verdictAnimating = true;
    state.verdictJustRevealed = false;
    state.verdictLiveStatus = canRunLiveAi
      ? 'Going through your chats live to build your exact verdict…'
      : 'Scanning your timing, inside jokes, care cues & favorite words…';
    let step = 0;
    let aiDone = !canRunLiveAi;
    let minSpinDone = Boolean(reduced);
    const livePhrases = [
      'Scanning every era from day one to last text…',
      'Connecting early promises, shifts & silent gaps…',
      'Finding the quiet truth underneath the routine…',
      'Building a custom title & checking exact proof lines…',
    ];
    state.verdictSpinItem = ROULETTE_ITEMS[0];
    render();

    const maybeFinish = () => {
      if (aiDone && minSpinDone && state.verdictAnimating) {
        clearTimeout(verdictSpinTimer);
        verdictRevealTimer = setTimeout(finishReveal, 220);
      }
    };

    if (canRunLiveAi) {
      const targetSk = state.skeleton;
      const runGen = state._archiveGen;
      const ac = new AbortController();
      const timeoutId = setTimeout(() => ac.abort(), 24000);
      generateVerdictAI(rawMsgs, targetSk?.days || [], targetSk?.meta || {}, {
        engine: state.engine || 'auto',
        workerUrl: state.workerUrl,
        geminiKey: state.geminiKey,
        signal: ac.signal,
      }).then(async (fresh) => {
        if (runGen !== state._archiveGen || state.skeleton !== targetSk) return;
        if (fresh && targetSk?.meta) {
          targetSk.meta.aiExtras = {
            ...(targetSk.meta.aiExtras || {}),
            verdict_override: fresh,
          };
          await saveArchiveSkeleton(targetSk);
        }
      }).catch((e) => {
        if (e?.name !== 'AbortError') console.warn('Live verdict fallback:', e?.message || e);
      }).finally(() => {
        clearTimeout(timeoutId);
        if (runGen !== state._archiveGen || state.skeleton !== targetSk) return;
        aiDone = true;
        maybeFinish();
      });
    }

    const baseDelays = [65, 78, 92, 110, 132, 160, 195, 240, 300];
    const tick = () => {
      step += 1;
      const item = ROULETTE_ITEMS[step % ROULETTE_ITEMS.length];
      state.verdictSpinItem = item;
      const txtEl = document.getElementById('roulette-text');
      const subEl = document.getElementById('roulette-sub');
      const coreEl = document.querySelector('.roulette-core');
      if (txtEl) {
        txtEl.textContent = item.label;
        txtEl.classList.remove('roulette-tick');
        void txtEl.offsetWidth;
        txtEl.classList.add('roulette-tick');
      }
      if (subEl && canRunLiveAi && step % 3 === 0) {
        subEl.textContent = livePhrases[Math.floor(step / 3) % livePhrases.length];
      }
      if (coreEl) coreEl.innerHTML = verdict3dHtml(item.id, item.emoji, 'roulette-3d-emoji');

      if (step >= baseDelays.length) minSpinDone = true;
      if (aiDone && minSpinDone) {
        maybeFinish();
        return;
      }
      const nextDelay = step < baseDelays.length ? baseDelays[step] : 220;
      verdictSpinTimer = setTimeout(tick, nextDelay);
    };
    if (reduced) {
      maybeFinish();
    } else {
      verdictSpinTimer = setTimeout(tick, baseDelays[0]);
    }
  });

  // Tilt the inner frame against a stable hit area to avoid pointer feedback.
  const frame = appEl.querySelector('.verdict-tilt-frame');
  const stage = frame?.closest('.verdict-stage');
  const finePointer = window.matchMedia?.('(hover: hover) and (pointer: fine)').matches;
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (frame && stage && finePointer && !reducedMotion) {
    let raf = 0, x = 0, y = 0, targetX = 0, targetY = 0, lightX = 50, lightY = 24;
    const draw = () => {
      raf = 0;
      if (!frame.isConnected) return;
      x += (targetX - x) * .19;
      y += (targetY - y) * .19;
      frame.style.transform = `perspective(1200px) rotateX(${x.toFixed(2)}deg) rotateY(${y.toFixed(2)}deg)`;
      frame.style.setProperty('--mx', `${lightX}%`);
      frame.style.setProperty('--my', `${lightY}%`);
      if (Math.abs(targetX - x) + Math.abs(targetY - y) > .015) raf = requestAnimationFrame(draw);
    };
    const schedule = () => { if (!raf) raf = requestAnimationFrame(draw); };
    stage.addEventListener('pointermove', e => {
      if (e.pointerType === 'touch') return;
      const r = stage.getBoundingClientRect();
      if (!r.width || !r.height) return;
      lightX = Math.max(0, Math.min(100, (e.clientX - r.left) / r.width * 100));
      lightY = Math.max(0, Math.min(100, (e.clientY - r.top) / r.height * 100));
      targetX = (50 - lightY) * .085;
      targetY = (lightX - 50) * .085;
      schedule();
    }, { passive: true });
    stage.addEventListener('pointerleave', () => { targetX = 0; targetY = 0; schedule(); });
    stage.addEventListener('focusin', () => { targetX = 0; targetY = 0; schedule(); });
  }

  document.getElementById('btn-replay-walkthrough')?.addEventListener('click', () => {
    state.walkthroughStep = 1;
    state.walkthroughBurst = false;
    state.walkthroughExpanded = {};
    render();
  });
  const runEditorialGeneration = async ({ resume = false } = {}) => {
    if (state.editorialBusy || !state.skeleton) return;
    const targetSk = state.skeleton;
    const runGen = state._archiveGen;
    const ac = new AbortController();
    state.aiAbort?.abort?.();
    state.aiAbort = ac;
    state.editorialBusy = true;
    state.editorialPct = 5;
    state.editorialStatus = resume ? 'Picking up the remaining chapters…' : 'Reading your full timeline and planning chapters…';
    render();
    try {
      const rawMsgs = await ensureMessagesLoaded();
      if (runGen !== state._archiveGen || state.skeleton !== targetSk || ac.signal.aborted) return;
      const prevRep = resume && targetSk.meta?.editorialReport?.incomplete
        ? targetSk.meta.editorialReport
        : null;
      let lastRenderedChapterCount = prevRep?.chapters?.length || 0;
      let lastRenderedOutlineCount = prevRep?.outline?.length || 0;
      let checkpointChain = Promise.resolve();
      const edRep = await generateEditorialReportAI(rawMsgs, targetSk.days || [], targetSk.meta || {}, {
        engine: state.engine || 'auto',
        workerUrl: state.workerUrl || DEFAULT_WORKER_URL,
        geminiKey: state.geminiKey,
        signal: ac.signal,
        resumeFrom: prevRep,
        onProgress: (label, pct, partial) => {
          if (runGen !== state._archiveGen || state.skeleton !== targetSk || ac.signal.aborted) return;
          state.editorialStatus = label || '';
          state.editorialPct = Number(pct) || 0;
          if (partial && targetSk.meta) targetSk.meta.editorialReport = partial;
          if (state.tab !== 'oracle') return;
          const nextCount = partial?.chapters?.length || 0;
          const nextOutline = partial?.outline?.length || 0;
          const bar = appEl.querySelector('.br-progress-bar > i');
          const lblEl = appEl.querySelector('.br-progress-txt');
          if (bar && nextCount === lastRenderedChapterCount && nextOutline === lastRenderedOutlineCount) {
            bar.style.width = `${Math.max(4, Math.min(100, Number(pct) || 0))}%`;
            if (lblEl && label) lblEl.textContent = label;
            return;
          }
          lastRenderedChapterCount = nextCount;
          lastRenderedOutlineCount = nextOutline;
          render();
        },
        onCheckpoint: (partial) => {
          if (runGen !== state._archiveGen || state.skeleton !== targetSk || !targetSk.meta) return Promise.resolve();
          targetSk.meta.editorialReport = partial;
          checkpointChain = checkpointChain
            .then(() => (runGen === state._archiveGen && state.skeleton === targetSk ? saveArchiveSkeleton(targetSk) : undefined))
            .catch(() => {});
          return checkpointChain;
        },
      });
      await checkpointChain;
      if (runGen !== state._archiveGen || state.skeleton !== targetSk || ac.signal.aborted) return;
      if (edRep && targetSk.meta) {
        targetSk.meta.editorialReport = edRep;
        state.editorialStatus = edRep.incomplete ? (edRep.lastError || '') : '';
        showToast(edRep.incomplete ? `Saved ${edRep.chapters.length} of ${edRep.outline.length} chapters — tap Finish remaining anytime.` : 'Your full book report is ready.');
      } else {
        showToast('Need more text messages to write the full essay.', 'error');
      }
    } catch (e) {
      if (e?.name === 'AbortError' || runGen !== state._archiveGen || state.skeleton !== targetSk) return;
      state.editorialStatus = e?.message || 'Could not write report right now.';
      showToast(e?.message || 'Could not write report right now.', 'error');
    } finally {
      if (state.aiAbort === ac) state.aiAbort = null;
      if (runGen === state._archiveGen) {
        state.editorialBusy = false;
        state.editorialPct = 0;
        if (state.tab === 'oracle') render();
      }
    }
  };
  document.getElementById('btn-goto-report')?.addEventListener('click', () => {
    const hasRep = Boolean(state.skeleton?.meta?.editorialReport?.chapters?.length);
    state.reportQuizOpen = !hasRep;
    state.tab = 'oracle';
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  document.getElementById('btn-open-quiz')?.addEventListener('click', () => {
    state.reportQuizOpen = true;
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  document.getElementById('btn-cancel-quiz')?.addEventListener('click', () => {
    state.reportQuizOpen = false;
    render();
  });
  appEl.querySelectorAll('[data-rq-you]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (btn.dataset.rqSwap !== '1' || !state.skeleton?.meta) return;
      const oldYou = state.skeleton.meta.youName;
      state.skeleton.meta.youName = state.skeleton.meta.partnerName;
      state.skeleton.meta.partnerName = oldYou;
      state.skeleton.meta.readerPerspectiveConfirmed = true;
      state.cachedReportKey = '';
      const rawMsgs = state.parsed?.messages || state.savedArchive?.messages || [];
      await saveArchive(state.skeleton, rawMsgs, state.parsed?.mediaIndex);
      render();
    });
  });
  appEl.querySelectorAll('[data-rq-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!state.skeleton?.meta) return;
      const m = btn.dataset.rqMode;
      state.skeleton.meta.modeOverride = m;
      if (m !== 'auto') state.skeleton.meta.mode = m;
      if (m !== 'romantic') state.skeleton.meta.relationshipDetail = [];
      state.cachedReportKey = '';
      render();
    });
  });
  appEl.querySelectorAll('[data-rq-detail]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!state.skeleton?.meta) return;
      const val = btn.dataset.rqDetail;
      const next = toggleRelDetail(state.skeleton.meta.relationshipDetail, val);
      state.skeleton.meta.relationshipDetail = next;
      appEl.querySelectorAll('[data-rq-detail]').forEach((b) => {
        const on = next.includes(b.dataset.rqDetail);
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', String(on));
      });
    });
  });
  appEl.querySelectorAll('[data-rq-tone]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!state.skeleton?.meta) return;
      state.skeleton.meta.reportTone = btn.dataset.rqTone;
      appEl.querySelectorAll('[data-rq-tone]').forEach((b) => b.classList.toggle('is-active', b === btn));
    });
  });
  document.getElementById('btn-gen-editorial')?.addEventListener('click', async () => {
    const ctxEl = document.getElementById('br-rq-context');
    if (ctxEl && state.skeleton?.meta) {
      state.skeleton.meta.reportContext = String(ctxEl.value || '').trim().slice(0, 200);
      state.skeleton.meta.readerPerspectiveConfirmed = true;
    }
    state.reportQuizOpen = false;
    await runEditorialGeneration({ resume: false });
  });
  document.getElementById('btn-continue-editorial')?.addEventListener('click', () => runEditorialGeneration({ resume: true }));
  document.getElementById('btn-share-editorial')?.addEventListener('click', async () => {
    const rep = state.skeleton?.meta?.editorialReport;
    const chapters = Array.isArray(rep?.chapters)
      ? rep.chapters.map((c, i) => `${i + 1}. ${c.title}`).join('\n')
      : '';
    const text = [rep?.title || 'Afterglow Report', rep?.tagline || '', chapters ? `\nChapters:\n${chapters}` : '', `\nTry your own chat free: https://omegaumbra.github.io/afterglow/`].filter(Boolean).join('\n');
    try {
      if (navigator.share) await navigator.share({ title: rep?.title || 'Afterglow Report', text });
      else if (navigator.clipboard) { await navigator.clipboard.writeText(text); showToast('Report summary copied!'); }
    } catch {}
  });

  document.getElementById('btn-dl-receipt')?.addEventListener('click', () => openStoryShareSheet('receipt'));
  document.getElementById('btn-share-story-wrap')?.addEventListener('click', () => openStoryShareSheet('wrap'));
  document.getElementById('btn-share-verdict-card')?.addEventListener('click', () => openStoryShareSheet('verdict'));

  // Email My Report + Colorful 6-Digit OTP + Flowing RGB Beam
  const buildEmailReportPayload = () => {
    const s = state.skeleton;
    const er = s?.meta?.editorialReport;
    const mr = s?.meta?.mirrorAiReport;
    const edThemes = Array.isArray(er?.chapters) && er.chapters.length
      ? er.chapters.slice(0, 6).map((c) => `${c.title}${c.summary ? ` — ${c.summary}` : ''}`)
      : [];
    const mrThemes = Array.isArray(mr?.recurring_themes)
      ? mr.recurring_themes.map((t) => (typeof t === 'string' ? t : `${t.title}${t.detail ? ` — ${t.detail}` : ''}`))
      : [];
    const firstIntro = Array.isArray(er?.intro_blocks) ? er.intro_blocks.find((b) => b?.type === 'p' && b.text)?.text || '' : '';
    return {
      headline: er?.title || mr?.headline || `${s?.meta?.youName || 'You'} & ${s?.meta?.partnerName || 'Partner'} — Afterglow Report`,
      relationship: s?.meta?.inferredLabel || s?.meta?.mode || '',
      verdict: er?.tagline || mr?.verdict_line || s?.meta?.aiExtras?.verdict_override?.tagline || '',
      summary: firstIntro || mr?.dynamic || s?.arc?.summary || '',
      themes: edThemes.length ? edThemes : mrThemes,
    };
  };
  const sendEmailOtp = async () => {
    const email = (state.mailAddress || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      state.mailStatus = 'Enter a valid email address first.';
      state.mailStatusKind = 'error';
      render();
      return;
    }
    state.mailBusy = true;
    state.mailStatus = '';
    state.mailStatusKind = '';
    state.mailUnconfigured = false;
    render();
    try {
      const base = (state.workerUrl || DEFAULT_WORKER_URL).replace(/\/$/, '');
      const res = await fetch(`${base}/email/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not send verification code.');
      if (data.mode === 'unconfigured') {
        state.mailUnconfigured = true;
        state.mailStatus = 'Email delivery is not enabled yet.';
        state.mailStatusKind = '';
      } else {
        state.mailChallenge = data.challenge || '';
        state.mailOtpDigits = ['', '', '', '', '', ''];
        state.mailStep = 'otp';
        state.mailStatus = '';
      }
    } catch (e) {
      state.mailStatus = e?.message || 'Could not reach email service.';
      state.mailStatusKind = 'error';
    } finally {
      state.mailBusy = false;
      render();
      if (state.mailStep === 'otp') appEl.querySelector('.otp-box[data-otp-idx="0"]')?.focus();
    }
  };
  const verifyEmailAndSend = async () => {
    const otp = (state.mailOtpDigits || []).join('');
    if (otp.length !== 6) {
      state.mailStatus = 'Enter all 6 digits first.';
      state.mailStatusKind = 'error';
      render();
      return;
    }
    if (state.mailUnconfigured && !state.mailChallenge) {
      state.mailStep = 'sent';
      state.mailStatus = 'Preview complete — email delivery is not enabled yet.';
      state.mailStatusKind = 'ok';
      render();
      return;
    }
    state.mailBusy = true;
    state.mailStatus = '';
    state.mailStatusKind = '';
    render();
    try {
      const base = (state.workerUrl || DEFAULT_WORKER_URL).replace(/\/$/, '');
      const vRes = await fetch(`${base}/email/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: state.mailAddress.trim().toLowerCase(), otp, challenge: state.mailChallenge }),
      });
      const vData = await vRes.json().catch(() => ({}));
      if (!vRes.ok) throw new Error(vData.error || 'Wrong code — please try again.');
      state.mailVerifiedToken = vData.verifiedToken || '';
      const sRes = await fetch(`${base}/email/send-report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: state.mailAddress.trim().toLowerCase(),
          verifiedToken: state.mailVerifiedToken,
          report: buildEmailReportPayload(),
        }),
      });
      const sData = await sRes.json().catch(() => ({}));
      if (!sRes.ok) throw new Error(sData.error || 'Could not deliver report email.');
      state.mailStep = 'sent';
      state.mailStatus = 'Delivered to your inbox!';
      state.mailStatusKind = 'ok';
    } catch (e) {
      state.mailStatus = e?.message || 'Verification failed.';
      state.mailStatusKind = 'error';
    } finally {
      state.mailBusy = false;
      render();
    }
  };
  const mailInp = document.getElementById('inp-mail-report');
  if (mailInp) {
    mailInp.addEventListener('input', (e) => {
      state.mailAddress = e.target.value;
      const ok = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(state.mailAddress.trim());
      document.getElementById('mail-check-badge')?.classList.toggle('is-valid', ok);
    });
    mailInp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); sendEmailOtp(); } });
  }
  document.getElementById('btn-mail-create')?.addEventListener('click', sendEmailOtp);
  document.getElementById('btn-mail-resend')?.addEventListener('click', sendEmailOtp);
  document.getElementById('btn-mail-verify')?.addEventListener('click', verifyEmailAndSend);
  document.getElementById('btn-mail-clear')?.addEventListener('click', () => {
    state.mailAddress = '';
    state.mailStep = 'email';
    state.mailStatus = '';
    state.mailUnconfigured = false;
    render();
    document.getElementById('inp-mail-report')?.focus();
  });
  document.getElementById('btn-mail-change')?.addEventListener('click', () => {
    state.mailStep = 'email';
    state.mailOtpDigits = ['', '', '', '', '', ''];
    state.mailStatus = '';
    render();
    document.getElementById('inp-mail-report')?.focus();
  });
  document.getElementById('btn-mail-dl-html')?.addEventListener('click', () => {
    exportPortableHtml(state.skeleton, state.parsed?.messages || state.savedArchive?.messages || []);
  });
  const otpBoxes = [...appEl.querySelectorAll('.otp-box')];
  otpBoxes.forEach((box, idx) => {
    box.addEventListener('input', (e) => {
      const digit = String(e.target.value || '').replace(/\D/g, '').slice(-1);
      e.target.value = digit;
      state.mailOtpDigits[idx] = digit;
      box.classList.toggle('is-filled', Boolean(digit));
      if (digit && idx < 5) otpBoxes[idx + 1]?.focus();
      if (state.mailOtpDigits.every((d) => d.length === 1)) verifyEmailAndSend();
    });
    box.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace' && !box.value && idx > 0) {
        otpBoxes[idx - 1]?.focus();
      }
    });
    box.addEventListener('paste', (e) => {
      const text = (e.clipboardData || window.clipboardData)?.getData('text') || '';
      const digits = text.replace(/\D/g, '').slice(0, 6).split('');
      if (!digits.length) return;
      e.preventDefault();
      digits.forEach((d, k) => {
        if (otpBoxes[k]) {
          otpBoxes[k].value = d;
          state.mailOtpDigits[k] = d;
          otpBoxes[k].classList.add('is-filled');
        }
      });
      otpBoxes[Math.min(digits.length, 5)]?.focus();
      if (digits.length === 6) verifyEmailAndSend();
    });
  });
  document.getElementById('btn-dl-verdict')?.addEventListener('click', () => downloadSharePosterPng('verdict'));

  // Calendar sticker-stamping tray
  appEl.querySelectorAll('[data-pick-stamp]').forEach((btn) => {
    btn.onclick = () => {
      state.activeStamp = btn.dataset.pickStamp || '';
      render();
    };
  });
  if (state.activeStamp) {
    appEl.querySelectorAll('[data-date-cell]').forEach((cell) => {
      cell.onclick = (e) => {
        e.preventDefault();
        const dt = cell.dataset.dateCell;
        const map = loadDayStamps(state.skeleton);
        if (map[dt] === state.activeStamp) delete map[dt];
        else map[dt] = state.activeStamp;
        saveDayStamps(map, state.skeleton);
        render();
      };
    });
  }

  document.getElementById('btn-hide-verdict')?.addEventListener('click', () => {
    cancelVerdictEffects();
    state.verdictRevealed = false;
    state.verdictAnimating = false;
    state.verdictJustRevealed = false;
    if (state.theme !== state.baseTheme) setTheme(state.baseTheme || 'bubblegum', { persistBase: false });
    render();
  });
  document.getElementById('btn-apply-verdict-theme')?.addEventListener('click', () => {
    const v = state.skeleton?.verdict;
    if (v?.themeId) setTheme(v.themeId, { persistBase: false });
    render();
  });
  document.getElementById('btn-reset-base-theme')?.addEventListener('click', () => {
    setTheme(state.baseTheme || 'bubblegum', { persistBase: false });
    render();
  });

  // Dedicated Quiz & Coach (reshuffles fresh themed questions on every retake!)
  appEl.querySelectorAll('[data-quiz-q]').forEach((btn) => {
    btn.onclick = () => {
      state.quizJustShuffled = false;
      state.quizLastPickId = btn.dataset.quizQ;
      state.quizAnswers = { ...state.quizAnswers, [btn.dataset.quizQ]: btn.dataset.quizOpt };
      render();
    };
  });
  document.getElementById('btn-submit-quiz')?.addEventListener('click', () => {
    state.quizJustShuffled = false;
    state.quizLastPickId = '';
    state.quizSubmitted = true;
    render();
    spawnConfetti();
    appEl.querySelector('.quiz-score-poster')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });

  const shuffleLocalQuizDeck = (sk, nextRound) => {
    const rotDeck = QUIZ_ROUND_DECKS[(Math.max(1, nextRound) - 1) % QUIZ_ROUND_DECKS.length];
    const extras = sk.meta?.aiExtras || {};
    const srcKey = Array.isArray(extras.quiz_questions) && extras.quiz_questions.length
      ? 'quiz_questions'
      : (Array.isArray(extras.quiz_moments) && extras.quiz_moments.length ? 'quiz_moments' : null);
    const patch = { quiz_deck: { ...rotDeck, round: nextRound } };
    if (srcKey) {
      const curQs = [...extras[srcKey]];
      for (let i = curQs.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [curQs[i], curQs[j]] = [curQs[j], curQs[i]];
      }
      patch[srcKey] = curQs;
    }
    sk.meta.aiExtras = { ...extras, ...patch };
    saveArchiveSkeleton(sk).catch(() => {});
  };
  const scheduleQuizDealClear = () => {
    if (state._quizDealTimer) { clearTimeout(state._quizDealTimer); state._quizDealTimer = 0; }
    state._quizDealTimer = setTimeout(() => { state._quizDealTimer = 0; state.quizJustShuffled = false; }, 900);
  };
  const reshuffleQuizDeck = async () => {
    if (state.quizBusy || !state.skeleton) return;
    const targetSk = state.skeleton;
    const runGen = state._archiveGen;
    const prevList = targetSk.meta?.aiExtras?.quiz_questions || [];
    const curPrompts = prevList.map((q) => String(q?.prompt || '').trim()).filter(Boolean);
    const seen = [...new Set([...(state.quizSeenPrompts || []), ...curPrompts])].slice(-40);
    state.quizSeenPrompts = seen;
    const nextRound = (targetSk.meta?.aiExtras?.quiz_deck?.round || state.quizRound || 1) + 1;
    state.quizRound = nextRound;
    state.quizAnswers = {};
    state.quizSubmitted = false;
    state.quizLastPickId = '';
    state.quizJustShuffled = false;

    const canCallLive = state.engine !== 'local' && Boolean(state.workerUrl || state.geminiKey || (typeof globalThis !== 'undefined' && (globalThis.LanguageModel || globalThis.ai?.languageModel)));
    if (canCallLive) {
      state.quizBusy = true;
      render();
      appEl.querySelector('.quiz-deck-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      try {
        const rawMsgs = await ensureMessagesLoaded();
        if (runGen !== state._archiveGen || state.skeleton !== targetSk) return;
        const fresh = await generateFreshQuizAI(rawMsgs, targetSk.days || [], targetSk.meta || {}, {
          round: nextRound,
          previousPrompts: seen,
          engine: state.engine,
          workerUrl: state.workerUrl,
          geminiKey: state.geminiKey,
        });
        if (runGen !== state._archiveGen || state.skeleton !== targetSk) return;
        if (fresh?.questions?.length) {
          targetSk.meta.aiExtras = {
            ...(targetSk.meta.aiExtras || {}),
            quiz_questions: fresh.questions,
            quiz_deck: fresh.deck,
            ...(fresh.reflection_prompt ? { reflection_prompt: fresh.reflection_prompt } : {}),
          };
          state.quizJustShuffled = true;
          saveArchiveSkeleton(targetSk).catch(() => {});
          showToast(`Round ${fresh.deck.round}: ${fresh.deck.emoji} ${fresh.deck.name}!`);
        } else {
          shuffleLocalQuizDeck(targetSk, nextRound);
          state.quizJustShuffled = true;
          showToast('Shuffled a fresh round for you.');
        }
      } catch {
        if (runGen !== state._archiveGen || state.skeleton !== targetSk) return;
        shuffleLocalQuizDeck(targetSk, nextRound);
        state.quizJustShuffled = true;
        showToast('Couldn’t reach the generator — shuffled your deck for now.');
      } finally {
        if (runGen === state._archiveGen) {
          state.quizBusy = false;
          if (state.tab === 'quiz') render();
          scheduleQuizDealClear();
        }
      }
      return;
    }

    shuffleLocalQuizDeck(targetSk, nextRound);
    state.quizJustShuffled = true;
    render();
    appEl.querySelector('.quiz-deck-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    scheduleQuizDealClear();
  };
  document.getElementById('btn-reset-quiz')?.addEventListener('click', reshuffleQuizDeck);
  document.getElementById('btn-shuffle-quiz')?.addEventListener('click', reshuffleQuizDeck);
  document.getElementById('btn-copy-quiz')?.addEventListener('click', async () => {
    const txt = document.getElementById('quiz-summary-text')?.textContent || '';
    if (!txt) return;
    await navigator.clipboard.writeText(txt);
    const btn = document.getElementById('btn-copy-quiz');
    if (btn) {
      const prev = btn.textContent;
      btn.textContent = 'Copied summary!';
      setTimeout(() => { if (btn.isConnected) btn.textContent = prev; }, 1800);
    }
  });
  appEl.querySelectorAll('[data-launch-coach]').forEach((btn) => {
    btn.onclick = () => {
      state.oraclePersona = 'coach';
      state.tab = 'oracle';
      render();
      submitOracle(btn.dataset.launchCoach);
    };
  });
  document.getElementById('btn-launch-coach')?.addEventListener('click', () => {
    state.oraclePersona = 'coach';
    state.tab = 'oracle';
    render();
    window.scrollTo({ top: 0 });
  });

  // Oracle Studio
  document.getElementById('sel-persona')?.addEventListener('change', (e) => {
    state.oraclePersona = e.target.value;
    renderMuseDrawer();
  });
  document.getElementById('btn-cancel-oracle')?.addEventListener('click', () => state.oracleAbort?.abort());
  appEl.querySelectorAll('[data-ask]').forEach((btn) => { btn.onclick = () => submitOracle(btn.dataset.ask); });
  document.getElementById('oracle-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    submitOracle(document.getElementById('oracle-input')?.value.trim());
  });

  const oLog = document.getElementById('oracle-log');
  if (oLog) oLog.scrollTop = oLog.scrollHeight;

  hydrateLazyPhotos(appEl);
}

function releaseLandingMedia() {
  if (window.__agChatTryVidObs) { window.__agChatTryVidObs.disconnect(); window.__agChatTryVidObs = null; }
  if (window.__agHeroVidObs) { window.__agHeroVidObs.disconnect(); window.__agHeroVidObs = null; }
  if (window.__agChatTryRO) { window.__agChatTryRO.disconnect(); window.__agChatTryRO = null; }
  document.querySelectorAll('video.ct-video, #hero-preview-img').forEach((v) => {
    if (v.tagName !== 'VIDEO') return;
    try { v.pause(); } catch {}
    if (v.classList.contains('ct-video') && v.hasAttribute('src')) {
      v.removeAttribute('src');
      try { v.load(); } catch {}
    }
  });
}

/* ---------- Main Render Loop ---------- */
function render() {
  if (!state.skeleton || state.parsingBusy || state.scanError) return renderLanding();
  releaseLandingMedia();
  const s = state.skeleton;
  shellEl?.classList.add('has-archive');
  dockNav?.classList.remove('hidden');
  mobileDock?.classList.remove('hidden');
  btnExport?.classList.remove('hidden');
  btnNew?.classList.remove('hidden');

  if (archiveStatusBar) {
    archiveStatusBar.classList.remove('hidden');
    archiveStatusBar.innerHTML = `<span>${esc(s.meta.youName)} &amp; ${esc(s.meta.partnerName)} · ${esc(s.meta.startDate)} – ${esc(s.meta.endDate)} (${s.meta.dayCount}d)</span><span>${esc(s.meta.dayCount)} days</span>`;
  }

  document.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('active', b.dataset.tab === state.tab));

  let viewHtml = '';
  if (state.tab === 'story') viewHtml = renderStory();
  else if (state.tab === 'timeline') viewHtml = renderTimeline();
  else if (state.tab === 'days') viewHtml = renderAllDays();
  else if (state.tab === 'verdict') viewHtml = renderVerdict();
  else if (state.tab === 'quiz') viewHtml = renderQuiz();
  else viewHtml = renderOracle();

  const showAiBanner = Boolean(s.meta?.aiPending && !state.aiBannerDismissed && state.engine !== 'local' && (state.workerUrl || state.geminiKey));
  const aiBannerHtml = showAiBanner ? `
    <div class="ag-ai-banner" role="status" aria-live="polite">
      <div class="ag-ai-banner-text">
        <strong>${state.aiBusy ? 'Finishing your reading…' : 'Quick reading is open'}</strong>
        <span>${esc(state.aiBusy ? (state.mirrorStatus || 'Resuming where it left off…') : (s.meta.aiPendingMsg || 'Retry anytime to finish the full reading.'))}</span>
      </div>
      <div class="ag-ai-banner-actions">
        <button type="button" class="ag-ai-banner-btn" id="btn-ai-banner-retry"${state.aiBusy ? ' disabled' : ''}>${state.aiBusy ? 'Working…' : 'Finish reading'}</button>
        <button type="button" class="ag-ai-banner-x" id="btn-ai-banner-dismiss" aria-label="Dismiss notice">×</button>
      </div>
    </div>` : '';

  appEl.innerHTML = `${aiBannerHtml}<div class="view-shell" data-view="${esc(state.tab)}">${viewHtml}</div>${state.tab === 'timeline' ? renderMobileReadingProgress() : ''}`;

  if (showAiBanner) {
    document.getElementById('btn-ai-banner-dismiss')?.addEventListener('click', () => {
      state.aiBannerDismissed = true;
      render();
    });
    document.getElementById('btn-ai-banner-retry')?.addEventListener('click', async () => {
      if (state.aiBusy) return;
      const rawMsgs = state.parsed?.messages || state.savedArchive?.messages || [];
      if (!rawMsgs.length) return;
      state.aiBusy = true;
      render();
      const res = await autoEnrichUploadedArchive(rawMsgs, s.meta?.mode || 'auto', (msg) => {
        state.mirrorStatus = msg;
        const txt = appEl.querySelector('.ag-ai-banner-text span');
        if (txt) txt.textContent = msg;
      });
      if (res?.ok && !res?.partial && state.skeleton?.meta) {
        delete state.skeleton.meta.aiPending;
        delete state.skeleton.meta.aiPendingMsg;
        state.aiBannerDismissed = false;
        await saveArchive(state.skeleton, rawMsgs, state.parsed?.mediaIndex);
      } else if (res?.error && state.skeleton?.meta) {
        state.skeleton.meta.aiPendingMsg = res.error;
      }
      state.cachedReportKey = '';
      render();
    });
  }

  if (state.walkthroughStep > 0) {
    const rawMsgs = state.parsed?.messages || state.savedArchive?.messages || [];
    const edWk = state.cachedEditorial || buildEditorialChapters(rawMsgs, s.days || [], s.meta || {});
    const isFirstEnter = !state._wkShown;
    state._wkShown = true;
    appEl.insertAdjacentHTML('beforeend', renderWalkthroughOverlay({
      step: state.walkthroughStep,
      skeleton: s,
      editorial: edWk,
      messages: rawMsgs,
      expandedLong: state.walkthroughExpanded,
      burst: state.walkthroughBurst,
      isFirstEnter,
    }));
    const wkOverlay = appEl.querySelector('.wk-overlay');
    const clearWkTimer = () => {
      if (state._wkTimer) {
        clearTimeout(state._wkTimer);
        state._wkTimer = null;
      }
    };
    const closeWalkthrough = (openStory = false) => {
      clearWkTimer();
      state.walkthroughStep = 0;
      state.walkthroughBurst = false;
      state._wkShown = false;
      state._wkAdvancing = false;
      if (openStory) state.tab = 'story';
      render();
      if (openStory) window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    const transitionWkStep = (nextStep) => {
      clearWkTimer();
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      const stepEl = wkOverlay?.querySelector('.wk-step-anim');
      if (state._wkAdvancing) return;
      if (!stepEl || reduced) {
        state.walkthroughStep = nextStep;
        render();
        appEl.querySelector('.wk-overlay')?.scrollTo({ top: 0 });
        return;
      }
      state._wkAdvancing = true;
      stepEl.classList.add('is-exiting');
      state._wkTimer = setTimeout(() => {
        state._wkTimer = null;
        state._wkAdvancing = false;
        if (state.walkthroughStep <= 0) return;
        state.walkthroughStep = nextStep;
        render();
        appEl.querySelector('.wk-overlay')?.scrollTo({ top: 0 });
      }, 155);
    };

    enhanceWalkthroughOverlay(wkOverlay, {
      step: state.walkthroughStep,
      burst: state.walkthroughBurst,
      onJumpDate: (dt) => {
        if (!dt) return;
        closeWalkthrough(false);
        jumpToDate(dt);
      },
    });

    document.getElementById('wk-skip')?.addEventListener('click', () => closeWalkthrough(false));
    document.getElementById('wk-prev')?.addEventListener('click', () => {
      if (state.walkthroughStep <= 1) closeWalkthrough(false);
      else transitionWkStep(state.walkthroughStep - 1);
    });
    document.getElementById('wk-next')?.addEventListener('click', () => {
      if (state.walkthroughStep < 7) {
        transitionWkStep(state.walkthroughStep + 1);
      } else {
        clearWkTimer();
        state.walkthroughStep = 8;
        state.walkthroughBurst = false;
        render();

        // Actually THINK during Step 8: curate real "Lines worth framing" across the full chat!
        const startedAt = Date.now();
        const setThinkSub = (txt) => {
          const subEl = document.getElementById('wk-think-sub');
          if (subEl) subEl.textContent = txt;
        };
        const finishThinking = () => {
          if (state.walkthroughStep !== 8 || state.walkthroughBurst) return;
          state.walkthroughBurst = true;
          const subEl = document.getElementById('wk-think-sub');
          if (subEl) subEl.textContent = 'Every quote checked against your real chat.';
          triggerWalkthroughBurst(appEl.querySelector('.wk-overlay'), () => closeWalkthrough(true));
        };

        const targetSk = state.skeleton;
        const runGen = state._archiveGen;
        const canAi = state.engine !== 'local' && Boolean(state.workerUrl || state.geminiKey || (typeof globalThis !== 'undefined' && (globalThis.LanguageModel || globalThis.ai?.languageModel)));
        const hasFramed = Array.isArray(targetSk?.meta?.aiExtras?.framed_lines) && targetSk.meta.aiExtras.framed_lines.length >= 2;

        if (!hasFramed && canAi && targetSk) {
          let settled = false;
          // Hard ceiling so nobody ever hangs if network drops
          state._wkTimer = setTimeout(() => {
            if (!settled && runGen === state._archiveGen && state.skeleton === targetSk) {
              settled = true;
              state._wkTimer = null;
              finishThinking();
            }
          }, 18000);
          (async () => {
            try {
              setThinkSub('Scanning your full chat for lines worth framing…');
              const msgsForFrame = await ensureMessagesLoaded();
              if (runGen !== state._archiveGen || state.skeleton !== targetSk || state.walkthroughStep !== 8) {
                settled = true;
                clearWkTimer();
                return;
              }
              setThinkSub('Checking context & verifying every quote…');
              const curated = await generateFramedLinesAI(msgsForFrame, targetSk.days || [], targetSk.meta || {}, {
                engine: state.engine,
                workerUrl: state.workerUrl,
                geminiKey: state.geminiKey,
              });
              if (runGen !== state._archiveGen || state.skeleton !== targetSk) {
                settled = true;
                clearWkTimer();
                return;
              }
              if (curated?.length && targetSk.meta) {
                targetSk.meta.aiExtras = {
                  ...(targetSk.meta.aiExtras || {}),
                  framed_lines: curated,
                };
                saveArchiveSkeleton(targetSk).catch(() => {});
              }
            } catch {
              // Fall back cleanly to smart local quote filter
            } finally {
              if (!settled && runGen === state._archiveGen && state.skeleton === targetSk && state.walkthroughStep === 8) {
                settled = true;
                clearWkTimer();
                const waitMore = Math.max(0, 1200 - (Date.now() - startedAt));
                state._wkTimer = setTimeout(() => {
                  state._wkTimer = null;
                  if (runGen === state._archiveGen && state.skeleton === targetSk) finishThinking();
                }, waitMore);
              }
            }
          })();
        } else {
          state._wkTimer = setTimeout(() => {
            state._wkTimer = null;
            finishThinking();
          }, 1450);
        }
      }
    });
    document.getElementById('wk-finish')?.addEventListener('click', () => closeWalkthrough(true));
    appEl.querySelectorAll('[data-wk-expand]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = btn.dataset.wkExpand;
        const nextExp = !state.walkthroughExpanded?.[idx];
        state.walkthroughExpanded = { ...(state.walkthroughExpanded || {}), [idx]: nextExp };
        const bubble = wkOverlay?.querySelector(`[data-wk-long-body="${idx}"]`);
        if (bubble) {
          bubble.classList.toggle('is-expanded', nextExp);
          btn.textContent = nextExp ? 'Show less' : 'See more';
          btn.setAttribute('aria-expanded', nextExp ? 'true' : 'false');
        } else {
          render();
        }
      });
    });
  } else {
    state._wkShown = false;
    state._wkAdvancing = false;
    if (state._wkTimer) {
      clearTimeout(state._wkTimer);
      state._wkTimer = null;
    }
  }

  if (state.tab === 'timeline') {
    buildDayLineGraph(document.getElementById('day-line-graph'), s.days);
  } else if (state.tab === 'story') {
    animateStatCounters(appEl);
  }
  observeGlowReveals(appEl);
  renderMuseDrawer();
  bindDashboardEvents();
}

let glowObserver = null;
function observeGlowReveals(root) {
  if (glowObserver) { glowObserver.disconnect(); glowObserver = null; }
  const targets = [...root.querySelectorAll('.ed-block, .dp-ksa-card, .reveal-card, .story-magazine, .story-split, .wrapped-poster, .quiz-card')];
  if (!targets.length) return;
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (reduced || typeof IntersectionObserver !== 'function') {
    targets.forEach((el) => el.classList.add('is-revealed'));
    return;
  }
  const vh = window.innerHeight || 900;
  glowObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-revealed');
        glowObserver?.unobserve(entry.target);
      }
    }
  }, { threshold: 0.06, rootMargin: '0px 0px -24px 0px' });
  for (const el of targets) {
    const rect = el.getBoundingClientRect();
    if (rect.top < vh * 1.02 && rect.bottom > 0) {
      requestAnimationFrame(() => el.classList.add('is-revealed'));
    } else {
      glowObserver.observe(el);
    }
  }
}

/* Names can be corrected after import. Rebuild all readings with the same names. */
const nameDialog = document.createElement('dialog');
nameDialog.className = 'name-dialog';
nameDialog.setAttribute('aria-labelledby', 'name-dialog-title');
nameDialog.innerHTML = `
  <form id="name-edit-form">
    <h2 id="name-dialog-title">Edit chat names</h2>
    <p>Choose the names shown throughout your Story, timeline and quiz.</p>
    <label>Your name <input name="you" maxlength="60" required autocomplete="off"></label>
    <label>Other person <input name="partner" maxlength="60" required autocomplete="off"></label>
    <p class="name-edit-error" role="alert"></p>
    <div class="row-gap"><button type="button" class="btn-ghost" data-close-names>Cancel</button>
      <button type="submit" class="btn-primary">Save names</button></div>
  </form>`;
document.body.appendChild(nameDialog);
document.addEventListener('click', e => {
  if (!e.target.closest('[data-edit-names]') || !state.skeleton || !(state.parsed?.messages?.length || state.parsed?.months?.length)) return;
  const form = nameDialog.querySelector('form');
  form.elements.you.value = state.skeleton.meta.youName;
  form.elements.partner.value = state.skeleton.meta.partnerName;
  nameDialog.querySelector('.name-edit-error').textContent = '';
  nameDialog.showModal();
});
nameDialog.querySelector('[data-close-names]').onclick = () => nameDialog.close();
nameDialog.querySelector('form').onsubmit = async e => {
  e.preventDefault();
  const form = e.currentTarget, error = nameDialog.querySelector('.name-edit-error');
  const you = form.elements.you.value.trim(), partner = form.elements.partner.value.trim();
  const old = state.skeleton.meta;
  const loadedMsgs = await ensureMessagesLoaded();
  if (!loadedMsgs.length) {
    error.textContent = 'Full chat messages are unavailable for this archive.';
    return;
  }
  const otherNames = new Set(loadedMsgs.map(m => m.sender)
    .filter(n => n !== old.youName && n !== old.partnerName));
  if (!you || !partner || you.toLocaleLowerCase() === partner.toLocaleLowerCase() ||
      [...otherNames].some(n => [you, partner].some(v => v.toLocaleLowerCase() === n.toLocaleLowerCase()))) {
    error.textContent = 'Use two distinct names that do not match another participant.';
    return;
  }
  const messages = loadedMsgs.map(m => {
    const sender = m.sender === old.youName ? you : m.sender === old.partnerName ? partner : m.sender;
    if (sender === m.sender) return m;
    const { nameRecoveryReason, ...rest } = m;
    return { ...rest, originalSender: m.originalSender || m.sender, sender };
  });
  const submit = form.querySelector('[type="submit"]');
  submit.disabled = true;
  try {
    const skeleton = await runWorkerBuild({ messages, youName: you, partnerName: partner,
      modeOverride: state.modeOverride || 'auto', partnerFilter: 'all', phraseOverrides: state.phraseOverrides });
    state.parsed.messages = messages;
    state.skeleton = skeleton;
    state.participants = detectParticipants(messages);
    state.partnerFilter = 'all';
    state.oracleLog = [];
    nameDialog.close();
    render();
    await saveArchive(skeleton, messages, state.parsed.mediaIndex);
  } catch {
    if (nameDialog.open) error.textContent = 'Could not rebuild the reading. Please try again.';
  } finally {
    submit.disabled = false;
  }
};

/* ---------- Global Wiring ---------- */
renderThemePopover();

document.querySelectorAll('[data-tab]').forEach((b) => {
  b.onclick = () => {
    cancelVerdictEffects();
    state.tab = b.dataset.tab;
    render();
    window.scrollTo({ top: 0, behavior: 'auto' });
  };
});

document.addEventListener('visibilitychange', () => {
  document.body.classList.toggle('ag-tab-hidden', document.hidden);
  if (document.hidden) {
    cancelVerdictEffects();
    document.querySelectorAll('video').forEach((v) => { try { v.pause(); } catch {} });
  } else {
    const heroVid = document.getElementById('hero-preview-img');
    if (heroVid?.tagName === 'VIDEO' && window.__agHeroVisible !== false && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      heroVid.play?.().catch(() => {});
    }
    window.__agResumeVisibleCarouselVideos?.();
  }
});

window.addEventListener('pagehide', () => {
  cancelVerdictEffects();
  if (activeSparklerStop) { try { activeSparklerStop(); } catch {} }
  document.querySelectorAll('video').forEach((v) => { try { v.pause(); } catch {} });
});

brandHome?.addEventListener('click', () => {
  if (state.skeleton) {
    state.tab = 'story';
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
});

dockSplash?.addEventListener('click', (e) => cycleSplash(e.currentTarget));

btnThemeDrawer?.addEventListener('click', (e) => {
  e.stopPropagation();
  const isHidden = themePopover?.classList.toggle('hidden');
  btnThemeDrawer.setAttribute('aria-expanded', isHidden ? 'false' : 'true');
});
btnCloseThemes?.addEventListener('click', () => {
  themePopover?.classList.add('hidden');
  btnThemeDrawer?.setAttribute('aria-expanded', 'false');
});
document.addEventListener('click', (e) => {
  if (themePopover && !themePopover.classList.contains('hidden')) {
    if (!themePopover.contains(e.target) && !btnThemeDrawer?.contains(e.target)) {
      themePopover.classList.add('hidden');
      btnThemeDrawer?.setAttribute('aria-expanded', 'false');
    }
  }
});

// Save HTML & New chat (protected by 750ms Hold-to-Confirm micro-interaction)
btnExport?.addEventListener('click', () => state.skeleton && exportPortableHtml(state.skeleton));
async function performNewChatReset() {
  state._archiveGen += 1;
  state.aiAbort?.abort?.();
  state.aiAbort = null;
  state.localReadingAbort?.abort();
  if (state._quizDealTimer) { clearTimeout(state._quizDealTimer); state._quizDealTimer = 0; }
  if (state._wkTimer) { clearTimeout(state._wkTimer); state._wkTimer = null; }
  state.parsed?.mediaIndex?.revokeAll?.();
  state.parsed = null;
  state.skeleton = null;
  state.selectedDate = null;
  state.editorialBusy = false;
  state.editorialPct = 0;
  state.editorialStatus = '';
  state.verdictRevealed = false;
  state.quizAnswers = {};
  state.quizSubmitted = false;
  state.quizBusy = false;
  state.quizRound = 0;
  state.quizSeenPrompts = [];
  state.quizJustShuffled = false;
  state.quizLastPickId = '';
  state.oracleLog = [];
  state.museOpen = false;
  state.cachedReportKey = '';
  state.cachedEditorial = null;
  state.cachedDeepReport = null;
  state.cachedMirrorReport = null;
  state.mirrorStatus = '';
  state.mirrorSetupOpen = false;
  state.mirrorContextOpen = false;
  state.mirrorAbort?.abort();
  state._modeCache?.clear?.();
  if (state.theme.startsWith('verdict-')) setTheme(state.baseTheme || 'anime');
  await clearArchive();
  render();
  showToast('Archive cleared. Ready for a new chat.');
}

// Lightbox
lightbox?.addEventListener('click', () => lightbox.classList.add('hidden'));
lbClose?.addEventListener('click', () => lightbox?.classList.add('hidden'));

// Privacy modal
document.addEventListener('click', (e) => {
  if (e.target.closest?.('[data-open-privacy]')) {
    privacyModal?.classList.remove('hidden');
  }
});
privacyModal?.addEventListener('click', (e) => {
  if (e.target === privacyModal) privacyModal.classList.add('hidden');
});
pvClose?.addEventListener('click', () => privacyModal?.classList.add('hidden'));

// Arrow-key stepping on Timeline + Escape closes popovers/drawers
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    themePopover?.classList.add('hidden');
    btnThemeDrawer?.setAttribute('aria-expanded', 'false');
    lightbox?.classList.add('hidden');
    privacyModal?.classList.add('hidden');
    if (state.museOpen) { state.museOpen = false; renderMuseDrawer(); }
    return;
  }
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

// Oneko companion pet
const neko = initOneko();
if (neko && selPet) {
  selPet.value = neko.isEnabled() ? neko.getSkin() : 'off';
  selPet.onchange = () => neko.setSkin(selPet.value);
}

// Safe toast + image fallback + global runtime error boundary (CSP-clean)
let toastTimer = 0;
function popCandyBurst(el) {
  if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r = el.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  const colors = ['#ff5ca8', '#ff6b2b', '#ffd166', '#3b82f6', '#4ade80', '#dcc9f2'];
  for (let i = 0; i < 10; i++) {
    const p = document.createElement('span');
    const angle = (Math.PI * 2 * i) / 10 + (Math.random() - 0.5) * 0.35;
    const dist = 36 + Math.random() * 44;
    const isRibbon = i % 2 === 0;
    p.style.cssText = `position:fixed;left:${cx}px;top:${cy}px;width:${isRibbon ? 10 : 7}px;height:${isRibbon ? 4 : 7}px;border-radius:999px;background:${colors[i % colors.length]};pointer-events:none;z-index:99999;transform:translate(-50%,-50%);`;
    document.body.appendChild(p);
    const anim = p.animate([
      { transform: 'translate(-50%,-50%) scale(0.9) rotate(0deg)', opacity: 1 },
      { transform: `translate(calc(-50% + ${Math.cos(angle) * dist}px), calc(-50% + ${Math.sin(angle) * dist + 14}px)) scale(0.25) rotate(${180 + i * 35}deg)`, opacity: 0 },
    ], { duration: 640 + Math.random() * 140, easing: 'cubic-bezier(.16, 1, .3, 1)', fill: 'forwards' });
    anim.onfinish = () => p.remove();
    setTimeout(() => p.remove(), 900);
  }
}

function showToast(msg, kind = 'info') {
  let el = document.getElementById('ag-toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'ag-toast';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    document.body.appendChild(el);
  }
  el.className = `ag-toast ag-toast-${kind}`;
  el.textContent = String(msg || '');
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
}

document.addEventListener('error', (e) => {
  const img = e.target;
  if (!(img instanceof HTMLImageElement)) return;
  if (img.dataset.fallbackSrc) {
    const next = img.dataset.fallbackSrc;
    delete img.dataset.fallbackSrc;
    img.src = next;
    return;
  }
  if (img.dataset.fallbackEmoji) {
    const span = document.createElement('span');
    span.className = img.dataset.fallbackCls || 'verdict-3d-emoji-fallback';
    span.textContent = img.dataset.fallbackEmoji;
    img.replaceWith(span);
    return;
  }
  if (img.dataset.hideOnError) {
    img.remove();
  }
}, true);

const SILENT_GLOBAL_ERR_RE = /canvas|webgl|getcontext|roundrect|drawimage|toblob|todataurl|resizeobserver|script error|aborterror|the operation was aborted|play\(\) request was interrupted|notallowederror|notsupportederror|reading 'scale'|reading 'fillrect'|reading 'clearrect'|reading 'animate'|failed to execute 'animate'/i;
let lastGlobalErrAt = 0;
function reportGlobalError(rawMsg) {
  const msg = String(rawMsg || '');
  if (!msg || SILENT_GLOBAL_ERR_RE.test(msg)) {
    try { console.warn('[Afterglow suppressed non-fatal error]', msg); } catch {}
    return;
  }
  const now = Date.now();
  if (now - lastGlobalErrAt < 2500) return;
  lastGlobalErrAt = now;
  try { console.warn('[Afterglow runtime error]', msg); } catch {}
  try { showToast('Something hiccuped — please try that again.', 'info'); } catch {}
}
window.addEventListener('error', (e) => {
  if (e?.target && e.target !== window) return;
  reportGlobalError(e?.error?.message || e?.message || '');
});
window.addEventListener('unhandledrejection', (e) => {
  reportGlobalError(e?.reason?.message || String(e?.reason || ''));
});

/* ---------- Micro-Interactions (v150) ---------- */
let lastMiTab = null;
const microUi = bindMicroInteractions({
  appEl,
  dockNav,
  btnNew,
  onHoldNewChat: performNewChatReset,
  onShortNewChatHint: () => showToast('Hold "New chat" briefly to clear this archive.'),
  onQuickSearch: (q) => {
    if (!state.skeleton) return;
    state.tab = 'oracle';
    render();
    submitOracle(q);
  },
});

const syncMicro = () => {
  const tabChanged = Boolean(state.skeleton) && lastMiTab !== null && lastMiTab !== state.tab;
  lastMiTab = state.skeleton ? state.tab : null;
  microUi.refresh({ hasArchive: Boolean(state.skeleton), parsingBusy: state.parsingBusy, tabChanged });
};
let miRaf = 0;
new MutationObserver(() => {
  if (miRaf) return;
  miRaf = requestAnimationFrame(() => { miRaf = 0; syncMicro(); });
}).observe(appEl, { childList: true });
dockNav?.addEventListener('click', () => requestAnimationFrame(() => microUi.syncTabGlide(dockNav)));

/* ---------- Boot ---------- */
setTheme(state.theme);
render();
syncMicro();
loadArchive().then((saved) => {
  if (saved?.skeleton?.days?.length && !state.skeleton) {
    state.savedArchive = saved;
    render();
  }
});
