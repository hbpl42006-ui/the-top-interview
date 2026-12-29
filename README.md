# The Top Interview

A ground-reporting and interview-based digital news network — Next.js 16 (App Router), TypeScript, Tailwind CSS,
Prisma + PostgreSQL, Auth.js v5, and Cloudinary for media.

## Quick start (local development)

Requires Node 20+ and a PostgreSQL database. The fastest way to get one locally is Docker:

```bash
# 1. Start a local Postgres
docker run -d --name tti-postgres -e POSTGRES_USER=tti -e POSTGRES_PASSWORD=tti_dev_password \
  -e POSTGRES_DB=thetopinterview -p 5432:5432 postgres:16-alpine

# 2. Configure environment
cp .env.example .env
# edit .env: DATABASE_URL, AUTH_SECRET (openssl rand -base64 32), SEED_ADMIN_PASSWORD

# 3. Install deps, migrate, seed
npm install
python backend/manage.py migrate
npm run db:seed

# 4. Run
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Admin CMS is at `/admin/login` — the seed script prints the
login email; the password is whatever you set as `SEED_ADMIN_PASSWORD`.

## What's real

Everything below is implemented against a real PostgreSQL database, not mock data — verified end to end
(migrations applied, seeded, logged in, created/edited/deleted real rows, confirmed in the database directly):

| Area | Status |
|---|---|
| Database | PostgreSQL via Django ORM. Current migrations live under `backend/*/migrations/`; the legacy SQL migration archive is retained for reference |
| Public site | Every page (home, news, ground reports, interviews, podcasts, videos, special reports, categories, locations, reporters, trending, search) reads live from Postgres |
| Admin CMS | One Content section for News, Ground Reports, Interviews and Special Reports, with draft, review, schedule and publish steps. Podcasts, Videos, Categories, Locations, Reporters, reader messages, Newsletter and Settings have their own pages. All of it goes through `/api/cms/` on the Django API |
| Authentication | Auth.js v5, credentials + bcrypt, JWT sessions. `/admin/*` is protected by `src/proxy.ts` (Edge-safe check) **and** a server-side session check in every admin layout/page (defense in depth) |
| Authorization | Role checks in `backend/cms/permissions.py` on every admin endpoint. `src/lib/admin/roles.ts` only hides menus |
| Public forms | Contact, Newsletter, Public Voice, comments and "Send Us News" are checked and rate limited by the API and saved to Postgres |
| Search | `/api/search` proxies Django ORM search across news, ground reports, interviews, podcasts, and reporters |
| Pagination | `/news` is paginated (`?page=`) rather than loading everything at once |
| SEO | Per-page metadata, Open Graph, JSON-LD (NewsArticle/VideoObject/BreadcrumbList/NewsMediaOrganization), dynamic `sitemap.xml`/`robots.txt` — all generated from live DB content |

**Not implemented** (clearly marked in code where relevant, with the env var that would unlock it):

| Feature | What's there now | To finish it |
|---|---|---|
| Cloudinary media upload | Admin image fields shrink photos, turn them into WebP and upload them. Returns a clear 503 if not configured | Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET` |
| Transactional email | Contact form saves to DB; no email is sent | Add `EMAIL_PROVIDER_API_KEY` (Resend/SendGrid) and call it from `src/app/api/contact/route.ts` |
| Visitor analytics | Built, off by default. No cookies, no IP addresses; visitors are a hash that changes every day | Set `NEXT_PUBLIC_ANALYTICS_ENABLED=true` and redeploy the website |
| Push notifications | Not implemented | Add a service worker + `NEXT_PUBLIC_VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY` |

## Environment variables

See `.env.example` for the full list with explanations. Required to run at all: `DATABASE_URL`, `AUTH_SECRET`,
`AUTH_URL`. Everything else is optional and degrades gracefully (e.g. uploads return a clear error instead of a
silent failure if Cloudinary isn't configured).

## Database

### Django backend setup (PowerShell)

```powershell
cd backend
.\venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python manage.py check
python manage.py showmigrations
python manage.py seed_data
python manage.py runserver
```

```bash
python backend/manage.py makemigrations       # create Django migrations locally
python backend/manage.py migrate               # apply migrations
npm run db:seed                                # seed bootstrap data; safe to re-run
```

**Connection limits**: `DATABASE_URL` includes `connection_limit=5` in `.env.example`. Next.js runs multiple
worker processes (dev server, `next build`'s static-generation workers), and each one opens its own Prisma
connection pool — without a limit, a handful of workers can exhaust a small Postgres instance's
`max_connections` and produce "Can't reach database server" errors during `next build`. Keep this param (or use
PgBouncer/Prisma Accelerate in production) rather than removing it.

Never reset production data; use Django migrations for schema changes.

## Roles

| Role | Can do |
|---|---|
| Super Admin | Everything, including user accounts and settings |
| Editor | Write, edit and publish any story, manage videos, podcasts, categories, reporters and reader messages |
| Reporter | Write own stories and send them for review. Cannot publish, and cannot open other reporters' stories |
| Viewer | Read stories, videos and podcasts. Changes nothing |

Older accounts with `ADMIN`, `VIDEO_EDITOR`, `PODCAST_MANAGER` or `MODERATOR` keep working with narrower rights.
`USER` is a reader account without admin access. The rules live in `backend/cms/permissions.py`.

## Content and publishing

- All four story types share the `Content` table (`backend/cms/models.py`). Fields only one type needs are in `extra`.
- Statuses: `DRAFT`, `IN_REVIEW`, `PUBLISHED`, `ARCHIVED`. A published story with a future `publishedAt` is scheduled and
  appears by itself at that time, so no background worker is needed.
- The old story tables are no longer read or written. They stay as a backup until someone drops them on purpose.
- Public endpoints return only published stories whose time has come. Drafts open only through a signed preview link that
  works for 2 hours.
- `python backend/manage.py clean_demo_content` lists demo stories and podcasts. Add `--apply` to archive them.

## News from readers

Readers send news at `/public-voice`. Editors check it at `/admin/submissions` and write an article from it. The raw
text is never public. See [SUBMISSIONS_AUDIT.md](SUBMISSIONS_AUDIT.md) for the steps, the roles and the server setup.

- Private files are in `PRIVATE_MEDIA_ROOT`, never on a public link.
- Run `python backend/manage.py tidy_submissions` once a day with cron. It deletes the files of rejected submissions
  after 90 days.

## Tests

```bash
cd backend
python manage.py test                                   # in-memory SQLite
TEST_DATABASE_URL=postgresql://... python manage.py test   # the same tests on Postgres
```

## Deploying to Railway

1. Push this repo to GitHub, create a new Railway project from it, and add a **PostgreSQL** plugin — Railway
   injects `DATABASE_URL` automatically (append `&connection_limit=5` to it in Railway's variables, or set a
   `PGBOUNCER_URL`-style pooled connection if you provision one).
2. Set the remaining required variables in Railway: `AUTH_SECRET`, `AUTH_URL` (your Railway public domain),
   and any optional ones you want (`CLOUDINARY_*`, etc).
3. Railway's Nixpacks builder runs `npm install` then `npm run build` automatically.
4. Add a **release/deploy command** in Railway of `python backend/manage.py migrate` so schema changes apply on every
   deploy without manual steps (or run it once manually the first time).
5. Start command is `npm start`, which runs `next start -p $PORT` — Railway sets `$PORT` itself; the app never
   hardcodes `3000` or `localhost` for the production listener.
6. Seed bootstrap data with `npm run db:seed`; set `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` to create the first admin.

## Project structure

```
backend/
  */models.py          Django ORM models
  */migrations/        Applied Django migration history
  core/management/commands/seed_data.py  Idempotent bootstrap seed
src/
  app/
    (site)/            Public site route group — has its own layout with the header/footer/nav
    admin/
      login/            Public login page (outside the protected group)
      (dashboard)/      Everything else under /admin — protected, has the sidebar shell
    api/                cms (passes admin requests to the Django API), upload, auth, search, track and public forms
  auth.ts / auth.config.ts   Auth.js v5 config, split for Edge (proxy) vs Node (everywhere else)
  proxy.ts             Edge request hook that protects /admin/* (Next 16's renamed "middleware")
  lib/
    data/               Server-only functions that read the public API, one file per content type
    admin/              Admin helpers: roles, API client, Indian time
    api-response.ts     Consistent {success, data|error} JSON envelope + safe error handling
    rate-limit.ts        In-memory per-IP rate limiting for public forms
    cloudinary.ts        Server-only media upload helper
  components/
    admin/              Admin shell, lists, story editor
    article/, cards/, home/, layout/, podcast/, search/   Public site UI
```

## Tech stack

- **Next.js 16** (App Router, Server Components, Server Actions for the login/logout flow)
- **TypeScript**, **Tailwind CSS v4**
- **Prisma 6** + **PostgreSQL**
- **Auth.js v5** (Credentials provider, JWT sessions, bcrypt password hashing)
- **Zod** for validation, **Tiptap** for the story editor, **lucide-react**/**react-icons** for icons
- **Cloudinary** for media storage (server-side only — the API secret never reaches the browser)
