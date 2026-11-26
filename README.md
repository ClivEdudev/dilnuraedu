# Dilnura Edu (name not final)

English lessons for a Navigate A1 Beginner class, with a teacher dashboard. Built from the ClivEdu Class
lesson engine (clivedu.me).

- **/** — students: lessons (two book units per lesson), word games, the class game.
- **/teacher/** — teacher sign-in (password chosen on the first visit). Today, students, payments
  (paid / not paid per month), groups, the shared room plan with the automatic planner, lessons
  (present on the board, open for students), games and tools (pick a student, timer, teams), backup.
- **/room/** — read-only room plan for the other teacher (no student data).
- **/live/** and **/play/** — the live class quiz (board + phones) and solo practice.
- **/games/** — memory, scramble, guess the word, odd one out, meanings (words from open lessons).

## Change the name
Edit `lessons/site.js` (`name`, `teacher`, `partner`, `room`) and `brand/site.webmanifest`.

## Run locally
`npm install && npm run dev` → http://localhost:8811 (in-memory server data).

## Deploy
Netlify, publish directory `.`, functions in `netlify/functions` (Netlify Blobs store `navclass`).
Forgot the teacher password: set `RESET_PASSWORD=yes` in Netlify, open /teacher/, choose a new one, remove the variable.

## Telegram bot (@dilnuraedubot)
Code: `netlify/lib/bot.mjs` (Blobs store `navbot`). Netlify environment variables:
`TELEGRAM_BOT_TOKEN` (from @BotFather, never in the code), optional `TELEGRAM_BOT_USERNAME` (default dilnuraedubot)
and `PUBLIC_URL` (default https://dilnuraedu.netlify.app). The webhook sets itself on the first sign-in;
`/api/health?fix=1` sets it again. The teacher connects her Telegram on the dashboard (Telegram tab).
Students sign in at /me/ (or the Sign in button on lesson pages).

## Lessons
`lessons/plan.js` lists the six paired-unit lessons. A lesson is `lessons/NN/lesson.js` (same slide and game
format as ClivEdu Class) + `lessons/NN/index.html` + a set in `lessons/live-sets.js`; set `ready: true` in plan.js.
Lessons 1 and 2 are written; 3–6 are planned.
