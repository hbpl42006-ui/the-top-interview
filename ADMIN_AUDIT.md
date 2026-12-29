# Admin panel audit

State of the admin before the `admin-cms-improvements` branch, and what the branch does about each point.
This repository is public, so security findings are described in general terms. The owner has the details.

## 1. Which admin is in use

There were two:

| Admin | Where | State |
|---|---|---|
| Custom admin | thetopinterview.com/admin (Next.js) | Looked complete, but most saves failed (see section 4) |
| Django admin | /admin/ on the API server | All models registered. Sign-in over HTTPS probably failed because no trusted origin was set |

The data cannot show which one editors use. A few video and podcast rows carry address patterns that only the custom
admin makes. **Decision:** the custom admin is now the only place to edit stories. The Django admin stays as an emergency tool for
developers, and its story and audit pages are read-only.

## 2. Content models

| Model | Table | Notes |
|---|---|---|
| NewsArticle, GroundReport, Interview, SpecialReport | one table each | Four copies of nearly the same model |
| Podcast, PodcastEpisode, Video, Guest | one table each | Kept |
| Category, Tag, State, City, Reporter, TeamMember | one table each | Kept |
| Comment, NewsSubmission, ContactSubmission, NewsletterSubscriber | one table each | Comments could only belong to news |
| Advertisement, SiteSetting, SocialLink, AnalyticsEvent | one table each | AnalyticsEvent was never written to |
| User, Notification, Bookmark | one table each | Nothing on the website uses the last two |

**Duplicated fields, confirmed.** The same idea had different names and rules in each story table:

| Idea | News | Ground Report | Interview | Special Report |
|---|---|---|---|---|
| Title | headline | headline | topic | title |
| Summary | excerpt | excerpt | excerpt | dek |
| Image | image | image | thumbnail | image |
| Place | city + locationLabel | city + locationLabel | none | location (text) |
| Reporter | yes | yes | yes | none |
| Category | link | none | free text | none |
| Tags | yes | yes | yes | none |
| Image description, SEO fields | none | none | none | none |

**Now:** one `Content` table with shared fields, and `extra` for what only one type needs.

## 3. API endpoints and permission checks (before)

| Endpoints | Check before | Now |
|---|---|---|
| `/api/news/*`, `/api/media/*`, `/api/core/*`, `/api/marketing/*` | Any signed-in account could write. No role check | Read-only, published items only |
| `/api/submissions/*`, comments | Missing or too loose | Send only. Reading needs an editor account |
| `/api/accounts/users/` | Any signed-in account | Own profile only. Accounts are managed by Super Admin |
| `/api/auth/login/` | No limit on tries | Rate limited |
| `/api/cms/*` | Did not exist | Role check on every endpoint, with an audit log |

29 Next.js route files under `src/app/api` repeated the same create, update and delete code. One pass-through
route (`/api/cms/[...path]`) replaces them.

## 4. Admin pages: pain points

- **Saving mostly failed.** The pages looked stories up by id while the API expected the web address, and category and reporter
  choices were ignored.
- **Some requests never reached the right code.** Rewrites sent admin routes to API addresses that do not exist.
- **The dashboard showed zeros** because it called the API without signing in.
- **One click on a status label published a draft**, with no checks. Delete had no confirmation.
- **Writing was a plain text box.** No headings, links, images, autosave or preview.
- **Special reports could have one chapter only**, and cities could not be edited.
- **17 menu items**, with four nearly identical story pages.
- **Reader features were broken:** posting a comment failed, and published reader stories never appeared.

## 5. Duplicated code

- 4 story models, serializers and view sets with the same logic
- 11 table components of 130 to 310 lines each, copied and changed slightly
- 29 API route files that repeated the same steps
- 7 `getAll...ForAdmin` functions that differed only in the address they called

## 6. Security issues found and fixed

- Admin endpoints without role checks, and reader data without enough protection
- Drafts and unapproved comments returned by public endpoints, with the website hiding them afterwards
- `DEBUG` on by default, a fallback signing key in the code, and open cross-origin access
- No server-side rate limits on public forms or sign-in
- Story text is now cleaned on the server before it is saved
- The upload route accepted roles that have no reason to upload

**The fixes protect the live site only after this branch is deployed.**

## 7. Content that is not real

Most seeded stories use random stock photos, and several carry a "Verified" label. Eight podcast episodes play sample music.
`python manage.py clean_demo_content` lists them, and `--apply` archives them and removes the labels. It has **not** been run
on live data, because the owner should first choose what to keep.

## 8. Differences from the brief

- The brief mentions Redis and Celery. Neither exists in this project. Scheduling works by comparing the publish time on each
  request, so no worker is needed.
- `python manage.py seed_data` creates only basic data. It does not create stories.

## 9. Data migration

1. `cms.0001_shared_content` creates the new tables.
2. `cms.0002_copy_stories` copies all stories and keeps their ids, addresses, dates, views, tags and comments.
3. The old tables are not changed or removed.

Going back: `python manage.py migrate cms zero` removes the new tables and the old code can run again. It refuses to run if stories
or comments were added after the change, so nothing is lost by accident. Take a database backup before deploying anyway.
