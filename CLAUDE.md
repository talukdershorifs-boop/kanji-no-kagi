# CLAUDE.md — Manabi (まなび日本語アカデミー)

Working rules for anyone (human or AI) changing this repository.

## 1. How to work
- **Think first.** Write down assumptions. If a request can be read two ways, ask before building.
- **Keep it simple.** The smallest change that solves the problem. No speculative features, no new abstractions "for later".
- **Surgical edits.** Touch only what the task needs; match the surrounding style; remove only code your own change made unused.
- **Verify.** Turn each task into a checkable goal (a test, a screenshot, `node --check`) and check it before calling it done.

## 2. Security (non-negotiable)
- Secrets live only in Render environment variables. Never in the repo, never in `index.html`/`kanji.html`, never in chat.
  `.env` files are git-ignored; only `.env.example` is committed.
- The frontend is public. Nothing in it may grant access: every permission check happens in `server/index.js`.
- Every API query that returns user data must be scoped to the signed-in user (or to their org with the right role).
  A user must never be able to read another user's rows by changing an id.
- Passwords: scrypt only. Login and sensitive routes keep their rate limits (HTTP 429).
- Keep the security headers (CSP, HSTS, X-Frame-Options, Permissions-Policy, nosniff) and the CORS allowlist.
- Payments are granted only after the provider confirms payment (`payment_status === 'paid'` or async success).
- Paid content shows a faint watermark with the user's ID; the screen blurs when the app goes to the background.
  These deter leaks — they cannot stop screenshots, so real protection stays server-side.

## 3. Content rules
- No legal, tax, pension or salary facts without an official source link.
- The operator is a Japanese business owner; no personal names of the developer anywhere in the app or docs.
- Japanese text uses furigana `漢字[かな]`; 日本 is read にほん.

## 4. Design system ("Yoru")
- Palette: night navy `#080D24 / #121C44`, jade accent `#22A274` (light `#7FE3BC`), gold detail `#E3A43A`. No pink, no purple-to-blue gradients.
- Glass only on chrome (header, tab bar, sheets, toasts); cards stay solid for legibility. Text contrast ≥ 4.5:1.
- One accent per screen. No cards inside cards. No icon tile above every heading.
- Motion: 150–300 ms, `cubic-bezier(.2,.8,.2,1)`, respect `prefers-reduced-motion`.
- Print stays plain paper: no glass, no watermark, visible table borders.

## 5. Checks before pushing
- `node --check` on the server and on the inline scripts of both pages.
- Playwright screenshots at 390 px width (light + dark) for any UI change; no horizontal overflow.
- Bump the service-worker cache name in `sw.js`.
