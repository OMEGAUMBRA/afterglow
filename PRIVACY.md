# Privacy, Security & Compliance Notes

Afterglow parses and stores exported WhatsApp, Instagram, Telegram, and Snapchat chats **inside your browser** (IndexedDB) — with zero accounts, zero analytics, zero payments, and no Afterglow database. By default, **selected chat excerpts/summaries** are sent through Afterglow's encrypted Cloudflare Worker proxy to Google Gemini to generate higher-quality readings (and you can switch to **Local-only** mode anytime under **AI & privacy**).

> Informational summary, not legal advice.

## 1. What Stays on Your Device
- Chat parsing, daily readings, timelines, verdicts, and quizzes run locally inside your browser (IndexedDB + `localStorage` preferences).
- Optional on-device AI modes (Chrome built-in Gemini Nano / WebLLM in a Web Worker) keep chat text on your device.
- No server-side user database exists on GitHub Pages.

## 2. Automated Readings, Upstream Providers & API Keys
- **Default routing (`auto`):** After parsing locally, Afterglow automatically sends **selected excerpts/summaries** (never your full raw export) over HTTPS to `afterglow-ai-worker.afterglow-web.workers.dev` (Cloudflare Worker, `Cache-Control: no-store`, CORS locked to `https://omegaumbra.github.io`, basic `[observability]` request logging enabled without logging chat prompts), which routes requests to upstream providers:
  - **Google Gemini** (`gemini-4-hydrogen` / `gemini-3.8-flash` / `gemini-3.5-flash-lite`, fallback `gemini-3.1-flash-lite`)
  - **Groq** (`openai/gpt-oss-120b` / `qwen/qwen3.8-27b`) — optional fallback if configured (compact prompts only)
  - **OpenRouter** (`openrouter/free`) — optional fallback if configured
  - Note: free-tier provider terms (including Google Gemini's free tier) may allow the provider to use submitted prompts to improve its models. These providers operate outside your device (cross-border processing).
- **Optional email delivery (when enabled):** If you request a report by email, your email address and report summary fields (headline, relationship label, verdict, summary, themes) are transmitted over HTTPS through the Worker to **Resend** (`api.resend.com`).
- **CDN requests:** Loading Google Fonts (`fonts.googleapis.com` / `fonts.gstatic.com`), JSZip (`cdn.jsdelivr.net`), animated/3D emoji assets, or optional on-device WebLLM weights (`esm.run` / `huggingface.co`) exposes your IP address to those CDNs under their own privacy policies.
- **Switching to 100% offline:** Open **AI & privacy** and select **Local** to keep every request strictly on your device with zero external network calls (including Editorial Report generation).
- **No hardcoded secrets:** Zero API keys or database secrets live in frontend code. The Worker stores provider keys strictly as encrypted Cloudflare Worker secrets (`npx wrangler secret put ...`). Any optional personal Gemini key stays in memory only unless you explicitly tick *"Keep this key saved on this device"* (unchecked by default).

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
