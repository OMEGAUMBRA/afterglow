# Afterglow

**Read your conversations, clearly and privately.**

Afterglow is a free, zero-signup web app that turns exported **WhatsApp, Instagram, Telegram, and Snapchat** chats into interactive timelines, year-by-day activity heatmaps, full chapters, real quote highlights, quizzes, and `9:16` Wrapped Story cards.

**[Try Afterglow live →](https://omegaumbra.github.io/afterglow/)** *(includes a built-in sample chat if you just want to explore)*

![Afterglow preview card](assets/og-preview.png)

---

## Why it's different

Most "WhatsApp Wrapped" sites stop at message counts and top emojis. Afterglow reads the arc of the whole conversation—whether it's a best friend, group chat, romantic partner, family thread, or colleague/batchmate:

- **Timeline & Daily Readings** — Day-by-day rhythm, reply gaps, message splits, and full context viewer on every quote.
- **Year-by-Day Heatmap** — See quiet spells, streaks, and peak stretches across the entire archive at a glance.
- **Chapters & Mirror Report** — Structured narrative chapters, turning points, green flags, and watchouts grounded in real excerpts.
- **Lines Worth Framing** — Filters out noise/links/bot prompts to surface memorable quotes with before-and-after context.
- **9:16 Wrapped Story Cards** — 4 shareable Story card layouts (`Wrap`, `Verdict`, `Receipt`, `Rhythm`) with a **Hide names** toggle before saving or sharing.
- **Dynamic Quiz Reshuffle** — 5 rotating themed question sets built around your actual chat moments.
- **Built-in Export Guide** — Step-by-step interactive walkthrough for WhatsApp, Instagram, Snapchat, and Telegram exports.
- **3 Themes** — Bubblegum, Sakura Anime, and Cozy Café (Midnight Velvet).

| Desktop Hero | Privacy Flow | Walkthrough Heatmap | Mobile |
| :---: | :---: | :---: | :---: |
| ![Desktop hero](docs/screenshots/landing-desktop.png) | ![Privacy strip](docs/screenshots/privacy-and-cards.png) | ![Heatmap walkthrough](docs/screenshots/heatmap-walkthrough.png) | ![Mobile view](docs/screenshots/mobile-landing.png) |

---

## Privacy & How Your Data Is Handled

- **No account or login.** No email, phone number, password, or chat database.
- **Raw file parsed locally.** Your `.zip`, `.txt`, `.json`, or `.html` export is streamed and parsed directly inside your browser (streaming `.zip` reader keeps large archives off our servers).
- **Wipe anytime.** Hold **New chat** to clear the local IndexedDB archive immediately.
- **Zero ads, zero trackers, zero data resale.**
- **Local-only option & optional summaries.** Deep narrative summaries can use an optional stateless proxy for short redacted excerpts—see the exact breakdown in [PRIVACY.md](PRIVACY.md) and [SECURITY.md](SECURITY.md).

---

## Supported Exports

- **WhatsApp** — `.txt` or `.zip` exports (iOS & Android formats, including multi-year chats)
- **Instagram** — Meta JSON (`message_*.json`) or HTML exports, single thread or multi-thread `.zip`
- **Telegram** — Machine-readable `result.json`
- **Snapchat** — `chat_history.json` / `snap_history.json`

---

## Run Locally & Tests

No build step required—plain ES modules and CSS:

```bash
python3 -m http.server 8000
# Open http://localhost:8000
```

Run the automated security audit and test suite:

```bash
npm run security
npm test
```

---

## Legal & Credits

- Not affiliated with WhatsApp, Meta, Instagram, Telegram, Snapchat, Discord, Google, or Apple.
- Summaries are for personal reflection and fun only—not therapy or legal advice.
- Animated emojis: Noto Emoji Animation (CC BY 4.0) & Fluent UI Emoji (MIT). Pixel pet: `oneko.js` (MIT, © 2022 adryd).
- [Privacy](PRIVACY.md) · [Security](SECURITY.md) · [Terms](TERMS.md)
