# Ulsans Christmas 2026 — трекер игр

Мобильная страница для турнира Ulsans Christmas 2026 (19.12.2026, Lenne Sulgpallikeskus).
Данные берутся с tournamentsoftware.com через `/api/day` (кэш 60 с на CDN Vercel).

- `index.html` — вся страница (ET/RU/EN, светлая/тёмная тема, Ulsans / все / ★ мои игроки)
- `api/day.js` — матчи дня + id игроков Ulsans
- `lib/parse.js` — разбор страниц tournamentsoftware
- `test/parse.test.js` — проверка парсера: `node test/parse.test.js`
