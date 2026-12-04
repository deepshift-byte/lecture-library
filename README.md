# Lecture Library

A private learning platform for one lecturer's students: lecture videos, chapter notes, chapter quizzes and a self-help library.

Next.js 15 (App Router) · PostgreSQL (Drizzle ORM) · Tailwind CSS. Built to run free on Vercel + Neon.

## What it does

**Students** sign up with their registration number (name, course, program, email, phone, password) and can:
- open each course → chapter: the lecture video, the chapter notes and the chapter quiz;
- watch videos inside the platform (custom player with full screen, speed and volume; YouTube links are not clickable), and download a video when the lecturer added a download link;
- take chapter quizzes: 30 random questions from the chapter's bank, options shuffled, instant marking with explanations, unlimited retakes, full result history;
- read notes and books in the protected reader, which remembers the last page and keeps a reading history;
- reset a forgotten password with a 6-digit code emailed to their registered address (with step-by-step instructions), with a recovery code from their Profile, or by sending a request to the admin.

**Admin** (`/admin`) can:
- see students, activity, reading statistics (readers, active this week, finished, average progress, time spent) and quiz statistics;
- handle password requests (one click creates a temporary password; the student must choose a new one at next sign-in), disable or delete accounts;
- add / edit / delete / restore courses, chapters, videos (YouTube link, category, optional download link) and books (Trash with restore);
- upload a course's full notes PDF once and split it into per-chapter notes by page range;
- manage each chapter's question bank (add, edit, delete, import JSON);
- edit the login page (photo, bio, access notice) and change the admin username/password.

### About content protection
Books and notes are converted to page images in the admin's browser at upload time; the PDF is never stored or served. The reader draws pages on a canvas, watermarks every page with the student's name and registration number, blocks right-click, copy, print and save shortcuts, hides the page when the window loses focus, and allows one reader window at a time. Page images are only served to signed-in users and are not cached by the browser.

No website can fully stop screenshots or a phone camera; these measures make copying hard and make leaks traceable.

YouTube videos cannot be downloaded through the player. To offer downloads, upload the video file to Google Drive/Dropbox and paste the link in the video's "Download link". Set lecture videos to **Unlisted** on YouTube.

## Deploy to Vercel (free)

1. Import this GitHub repository in Vercel (framework: Next.js, detected automatically).
2. Project → **Storage** → **Create / Connect Database** → **Neon (Postgres)**. This sets `DATABASE_URL`.
3. Project → Settings → **Environment Variables** (see `.env.example`):
   - `ADMIN_USERNAME` (default `admin`)
   - `ADMIN_INITIAL_PASSWORD` — your admin password (keep it out of git).
   - optional `NEXT_PUBLIC_SITE_NAME`.
   - `SMTP_USER` and `SMTP_PASS` to email password reset codes to students (Gmail: the address and an App Password; other providers also need `SMTP_HOST`/`SMTP_PORT`). Without them, the email option is hidden.
4. Deploy. The build runs `npm run vercel-build`: it applies migrations, creates the admin (once), and seeds the courses, chapters, YouTube videos and question banks from `content/`.
5. Sign in at `/admin/login`, then:
   - **Courses & quizzes → a course → "Upload the course notes and split them per chapter"** with the notes PDF (page ranges are pre-filled);
   - **Library → Add a book** for each self-help book.

## Local development

```bash
npm install
npm run db:setup   # uses an embedded PGlite database in .data/ when DATABASE_URL is not set
npm run dev
```

## Content files
- `content/courses.json` — courses, chapters, notes page ranges and YouTube ids (seeded once; edit later in the admin).
- `content/questions/<COURSE>-<NN>.json` — question banks: `[{ "text", "options": [..4], "answerIndex", "explanation" }]`. A bank is loaded only into an empty chapter bank.
