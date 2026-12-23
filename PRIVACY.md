# Privacy, Security & Compliance Notes

Afterglow processes exported WhatsApp, Instagram, Telegram, and Snapchat chats **privately inside your browser by default** — with zero accounts, zero analytics, zero payments, and zero uploads unless you explicitly opt into an external AI provider.

> Informational summary, not legal advice.

## 1. What Stays on Your Device
- Chat parsing, daily readings, timelines, verdicts, and quizzes run locally inside your browser (IndexedDB + `localStorage` preferences).
- Optional on-device AI modes (Chrome built-in Gemini Nano / WebLLM in a Web Worker) keep chat text on your device.
- No server-side user database exists on GitHub Pages.

## 2. Optional External AI & API Keys
- External providers (Gemini API, custom Cloudflare Worker, or Puter AI) are **off by default** and send only selected summaries/excerpts when you explicitly trigger them.
- **No hardcoded secrets:** Zero API keys or database secrets live in frontend code. Any optional Gemini key stays in memory only unless you explicitly tick *"Keep this key saved on this device"* (unchecked by default).
- If you deploy `worker/worker.js` yourself, store provider keys strictly in Cloudflare Worker secrets (`npx wrangler secret put ...`) and restrict `ALLOWED_ORIGINS`.

## 3. Security Hygiene & Incident Response (DPDP §8(5)–(6))
- **Upload validation:** `.zip` files are checked for PK magic bytes, binary files renamed to `.txt`/`.json`/`.html` are rejected, and uploads are capped at 120 MB.
- **CSP & XSS protection:** `index.html` ships a Content-Security-Policy meta tag (`object-src 'none'`, `base-uri 'self'`) and escapes rendered chat text; fallback image errors use delegated event listeners rather than inline `onerror` attributes.
- **72-hour breach reporting:** Static GitHub Pages hosting stores no user data centrally. If you self-host the optional `worker/worker.js` proxy and discover a breach involving user data, disable the Worker, rotate all keys, and notify affected users and the Data Protection Board within **72 hours**.

## 4. Children's Data & Age Consent (DPDP §9)
- Afterglow has no sign-up flow or backend collection of minors' personal data.
- If you are under 18, please use optional **external** AI providers only with parent or guardian consent. Local/on-device modes send zero chat data externally.

## 5. Tracking, Session Replay, Dark Patterns & Billing
- **Zero tracking or session replay:** No Google Analytics, PostHog, Hotjar, Microsoft Clarity, Sentry, heatmaps, keystroke recording, or tracking cookies.
- **No subscriptions / CCPA dark patterns:** Afterglow is free with no paywalls, hidden sign-ups, or cancel traps. You can erase all local browser data via your browser's site-data settings or the app's **New chat** reset.
- **No RBI e-mandates / payments:** Not applicable — no cards, billing, or auto-debits exist in this app.
