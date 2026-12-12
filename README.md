# Nihongo Global

Learn Japanese in your own language — Kanji (13,108 with stroke order), JLPT N5–N1 (grammar, 8,100+ words, listening, conversation, mock tests), JFT-Basic, 3 Kaigo caregiver books chapter by chapter, and live classes with teachers.

- **Web app:** https://talukdershorifs-boop.github.io/kanji-no-kagi/ (GitHub Pages — `index.html`, `kanji.html`, `data/`, `books/`)
- **API:** hosted separately (private repository).
- **Deploy:** push to `main` updates the site on GitHub Pages.

## Payments
Set `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` on the Render service (webhook URL: `/api/stripe/webhook`, event `checkout.session.completed`). Until then, plans are activated by an admin in the Admin → Users screen.

## Credits
Vocabulary lists: [open-anki-jlpt-decks](https://github.com/jamsinclair/open-anki-jlpt-decks) (MIT). Stroke order: [KanjiVG](https://kanjivg.tagaini.net) (CC BY-SA 3.0). Kanji data: [kanji-data](https://github.com/davidluzgouveia/kanji-data) (MIT).
