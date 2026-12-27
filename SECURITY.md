# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability in Afterglow, please report it privately via GitHub Security Advisories (`Security -> Report a vulnerability`) on `OMEGAUMBRA/afterglow` instead of opening a public issue.

Include:
- What file/endpoint is affected
- Steps to reproduce or a minimal proof of concept
- Expected impact

## Built-In Protections & Architecture

- **Raw file stays on device**: All chat parsing, timelines, verdicts, and quizzes run locally in the browser; selected excerpts are sent over HTTPS to the Cloudflare Worker proxy only unless the user switches to **Local** mode.
- **Strict Content Security Policy (CSP)**: No `'unsafe-inline'` in `script-src`, explicit `connect-src` allowlist, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, and `upgrade-insecure-requests`.
- **Subresource Integrity (SRI)**: Third-party runtime scripts (JSZip) carry a verified `sha384` integrity hash and `crossorigin="anonymous"`.
- **Upload & Archive Guards**: Magic-byte validation, 120 MB compressed limit, 5,000-entry zip-bomb limit, 150 MB uncompressed limit, and HTTPS-only remote link fetching with timeout and size caps.
- **Portable HTML Escaping**: `exportPortableHtml` HTML-escapes all user-derived content and embeds a locked-down CSP (`default-src 'none'`).
- **Cloudflare Worker Hardening**: Restricted `ALLOWED_ORIGINS`, JSON content-type & 192 KB body cap, upstream timeouts, prompt-injection system instruction guard, per-email/per-IP OTP rate limits, security response headers (`nosniff`, `DENY`, `no-referrer`, `no-store`), and generic client error responses.
- **Automated Security Check**: Run `npm run security` (`scripts/security-audit.mjs`) locally to verify CSP/SRI/sink/secret hygiene alongside `npm test`.

## Known Hosting Limits (Honest Threat Model)

- No website can be guaranteed 100% "hack-proof."
- **GitHub Pages** does not allow custom HTTP response headers (`Strict-Transport-Security` preload, `X-Frame-Options` / CSP `frame-ancestors`). Putting a custom domain behind Cloudflare adds full HTTP security headers and edge WAF / rate limiting.
- **Worker rate limiting** uses an in-memory `Map` that resets on isolate recycle. Add a Cloudflare WAF Rate Limiting rule if you expose a production Worker URL.
