# Staff Panel Plan for The Top Interview

## 1. Research Summary

### Existing Auth, Roles, and Protection
- **User model (`backend/accounts/models.py`)**: Single custom `User` table (`AUTH_USER_MODEL = 'accounts.User'`) with a `role` field (`SUPER_ADMIN`, `ADMIN`, `EDITOR`, `REPORTER`, `VIEWER`, `VIDEO_EDITOR`, `PODCAST_MANAGER`, `MODERATOR`, `USER`).
- **Django groups**: Migration `accounts/migrations/0005_staff_groups.py` creates three groups (`Reporter`, `Editor`, `Super Admin`) and assigns existing staff accounts (`REPORTER` -> `Reporter`, `EDITOR`/`ADMIN` -> `Editor`, `SUPER_ADMIN` -> `Super Admin`). `User.sync_group()` keeps the group synchronized whenever `role` changes.
- **Security fields**: Migration `accounts/migrations/0004_staff_security.py` adds `mustChangePassword`, `failedLogins`, and `lockedUntil` to `User`.
- **Single source of truth for permissions (`backend/cms/permissions.py`)**: Capability-based DRF permission classes (`PanelPermission`, `IsStaffMember`, `IsStaffAccount`, `requires()`, `ContentPermission`) enforce all access on the backend. `src/lib/admin/roles.ts` mirrors this map only to decide what menus and buttons to show.
- **Frontend protection**: NextAuth v5 (Auth.js) with JWT strategy (`src/auth.ts`, `src/auth.config.ts`) backed by Django SimpleJWT (`ACCESS_TOKEN_LIFETIME = 10 min`, `REFRESH_TOKEN_LIFETIME = 40 min`, `CHECK_REVOKE_TOKEN = True`). `src/proxy.ts` (Next.js 16 proxy convention) intercepts protected routes.
- **Existing `/admin` state**: Custom CMS UI at `/admin` backed by `/api/cms/` with 9 consolidated sidebar groups (covering the original ~17 models).
- **HBPL reference availability**: No HBPL source code is present in this workspace; the staff workspace layout and structure are built directly from the provided HBPL screenshots and specification.
- **Public-only floating button**: `FloatingTipButton` is rendered inside `src/app/(site)/layout.tsx`, so it appears only on the public site and never inside `/staff` or `/admin`.

### Backend Status (Already Implemented on `staff-panel`)
- `/api/staff/` (`backend/cms/staff_urls.py`, `backend/cms/staff_views.py`) exposes newsroom endpoints separately from `/api/cms/`.
- `/api/cms/` requires `SUPER_ADMIN` (except preview token endpoint).
- Django admin `/admin/` is wrapped by `SuperAdminSite` and `DjangoAdminGate` (`backend/accounts/django_admin.py`), restricting it to `SUPER_ADMIN` accounts and IPs listed in `DJANGO_ADMIN_ALLOWED_IPS`.
- Media library (`MediaAsset`, `cms/migrations/0003_staff_panel.py`) strips EXIF/GPS metadata from public copies and stores originals in private storage served only via 10-minute signed links.
- Login throttling (`LoginThrottle`: 10/min per email, `LoginAddressThrottle`: 30/min per IP) and account lockout (5 failed attempts -> 15 min lock + Super Admin notification and email if SMTP configured).
- Audit log (`AuditLog`) records sign-in, create, edit, submit, publish, archive, withdraw with review note, media upload/download/edit/hide, unlock, and profile/password updates.
- All 114 Django backend tests pass.

## 2. What Moves to Staff vs. What Stays Admin-Only

### Moved / Shared in `/staff` (via `/api/staff/`)
| Area | Purpose | Who Uses It in `/staff` |
| --- | --- | --- |
| Dashboard (`/staff`) | Hero banner, 4 stat tiles, review queue, workflow shortcuts | Reporter, Editor, Super Admin (and legacy staff roles) |
| My profile (`/staff/profile`) | View/edit own name, view role & reporter link, change password | All staff accounts |
| Change password (`/staff/password`) | Mandatory first-login password change gate | Staff with `mustChangePassword = true` |
| News, Ground Reports, Interviews (`/staff/content`) | Draft, edit, submit, schedule, publish stories | Reporter (own only), Editor (all) |
| Special Reports (`/staff/content?type=SPECIAL_REPORT`) | Long-form reports | Editor, Super Admin |
| Video stories (`/staff/content?hasVideo=true`) | Stories with attached video | Reporter (own), Editor (all) |
| Submissions (`/staff/submissions`) | Review citizen submissions | Reporter (assigned, no contact info), Editor (all + contact + verify) |
| Comments (`/staff/comments`) | Moderate reader comments | Editor, Super Admin (and Moderator) |
| Media library (`/staff/media`) | Upload, preview, download original, alt text, hide | Reporter (view/download/upload), Editor (also edit alt/hide) |
| Videos (YouTube synced) (`/staff/videos`) | Channel video overrides | Reporter (read-only), Editor (edit/hide) |
| Podcasts (`/staff/podcasts`) | Podcast episodes | Editor, Podcast Manager |
| Homepage highlights (`/staff/highlights`) | Lead stories and Breaking strip | Editor, Super Admin |
| Categories (`/staff/taxonomy?tab=categories`) | Manage categories | Editor, Super Admin |
| Locations (`/staff/taxonomy?tab=locations`) | Manage states and cities | Editor, Super Admin |

### Stays Admin-Only in `/admin` (via `/api/cms/`, `SUPER_ADMIN` only)
- Users & roles (`/admin/settings/users`), account unlock, password reset
- Team members (`/admin/settings/team`)
- Reporters directory management (`/admin/reporters`)
- Advertisements (`/admin/settings/ads`)
- Newsletter subscribers (`/admin/newsletter`)
- Contact messages (`/admin/inbox?tab=contact`)
- Visitor analytics setup (`/admin/settings/analytics`)
- System, SMTP test email, API configuration flags, DEBUG status (`/admin/settings/system`)
- Security alerts and locked account notices (`/admin` dashboard and `/admin/settings/users`)
- Full audit log (`/admin/settings/activity`)
- All content, submissions, and taxonomy oversight

## 3. Login Strategy Choice

**Choice: One login page (`/admin/login`) with role-based redirect** (with `/staff/login` redirecting to `/admin/login?callbackUrl=/staff`).

**Why:**
1. **Single security surface**: One rate-limited, lockout-protected authentication flow backed by `accounts.backends.NextAuthBackend` and `/api/auth/login/` prevents drift between two separate login forms.
2. **Simpler user experience**: Staff members do not have to remember which login URL belongs to their role. If a user signs in:
   - Accounts with `mustChangePassword = true` go straight to `/staff/password` and cannot access `/staff` or `/admin` until updated.
   - `SUPER_ADMIN` goes to `/admin` (or their requested valid `/admin/...` or `/staff/...` callback URL).
   - `EDITOR`, `REPORTER`, and other staff roles go to `/staff` (or their requested valid `/staff/...` callback URL).
   - `USER` (reader) accounts are denied staff/admin access.
3. **Hard separation after login**: Once signed in, visiting `/admin` as a non-Super-Admin returns **HTTP 403** via `src/proxy.ts` and a server-side 403 view, never the admin dashboard.

## 4. Permission Matrix

All permissions are enforced on the Django backend (`backend/cms/permissions.py`). Hiding UI items is only for usability.

| Action / Resource | Reporter | Editor | Super Admin |
| --- | --- | --- | --- |
| Access `/staff` workspace | Yes | Yes | Yes |
| Access `/admin` custom panel | **403** | **403** | Yes |
| Access Django `/admin/` (IP-restricted) | **No** | **No** | Yes (with allowed IP) |
| Access `/api/cms/*` | **403** | **403** | Yes |
| Access `/api/staff/*` | Yes (scoped) | Yes (scoped) | Yes |
| Create/edit own drafts (News, Ground Report, Interview, Video) | Yes | Yes | Yes |
| Create Special Reports | **403** | Yes | Yes |
| View/edit other reporters' drafts | **403** | Yes | Yes |
| Submit draft for review / withdraw own | Yes | Yes | Yes |
| Return story with review note (`NEEDS_INFO`) | **403** | Yes | Yes |
| Publish / schedule / unpublish / archive stories | **403** | Yes | Yes |
| View assigned citizen submissions (no contact info) | Yes | Yes | Yes |
| View all submissions & submitter contact details | **403** | Yes | Yes |
| Verify submissions & create article from submission | **403** | Yes | Yes |
| Tick "Reviewed by senior editor" | **403** | **403** | Yes |
| Moderate comments & contact messages | **403** | Yes (comments in `/staff`) | Yes |
| View, download original, upload to media library | Yes | Yes | Yes |
| Edit media alt text / hide media asset | **403** | Yes | Yes |
| YouTube synced videos | Read-only | Edit / hide | Edit / hide |
| Manage homepage highlights (Lead / Breaking) | **403** | Yes | Yes |
| Manage categories & locations | **403** | Yes | Yes |
| Manage users, roles, unlock accounts | **403** | **403** | Yes |
| Manage advertisements, team, newsletter | **403** | **403** | Yes |
| View SMTP test, API flags, DEBUG status | **403** | **403** | Yes |
| View full audit log | **403** | **403** | Yes |
| View/edit own profile & change own password | Yes | Yes | Yes |

## 5. URL Plan

### Frontend Routes (Next.js)
- `/admin/login`: Single login page with role-based redirect.
- `/staff/login`: Redirects to `/admin/login?callbackUrl=/staff`.
- `/forbidden`: 403 Forbidden page (served with HTTP 403 status via `src/proxy.ts`).
- `/staff`: Staff dashboard (hero, 4 stat tiles, review queue, workflow shortcuts).
- `/staff/profile`: Own profile and password change.
- `/staff/password`: Mandatory password change on first login.
- `/staff/content`: Story list (supports `?type=`, `?status=`, `?hasVideo=`, `?mine=`).
- `/staff/content/new`: Choose story type and write a draft.
- `/staff/content/[id]`: Story editor (auto-save, preview, review notes, submit/publish).
- `/staff/submissions`: Citizen submissions queue.
- `/staff/submissions/[id]`: Submission review detail (contact masked for reporters).
- `/staff/comments`: Comment moderation (editors and moderators; 403 for reporters).
- `/staff/media`: Media library (upload with EXIF stripping, preview, download original, alt text, hide).
- `/staff/videos`: YouTube synced videos (read-only for reporters, editable for editors).
- `/staff/podcasts`: Podcast episodes (editors and podcast managers).
- `/staff/highlights`: Homepage lead stories and breaking strip (editors only; 403 for reporters).
- `/staff/taxonomy`: Categories and locations tabs (editors only; 403 for reporters).
- `/admin/*`: Custom Super Admin panel (403 for non-Super-Admins).
- `/admin/settings/system`: System status and SMTP test email (Super Admin only).

### Backend API Routes (Django)
- `/api/auth/login/`: JWT login (rate-limited + lockout + audit logged).
- `/api/auth/refresh/`: JWT refresh (10 min access / 40 min refresh).
- `/api/accounts/users/me/`: Current user profile including `mustChangePassword`.
- `/api/staff/*`: Staff API (`dashboard/`, `profile/`, `password/`, `highlights/`, `content/`, `submissions/`, `comments/`, `categories/`, `states/`, `episodes/`, `videos/`, `media/`, `media/ticket/`, `media/upload/`, `media/file/<token>/`, `reporters/`).
- `/api/cms/*`: Super Admin API (everything above plus `users/`, `users/<id>/unlock/`, `alerts/`, `system/`, `audit/`, `ads/`, `team/`, `contact/`, `newsletter/`, `reporters/`).
- `/admin/`: Django admin (`SuperAdminSite` + `DjangoAdminGate` IP allowlist).

## 6. Security Controls
- **30-minute idle timeout**: NextAuth JWT tracks `lastActive` and expires after 30 minutes of inactivity; client-side idle watcher signs out automatically on both `/staff` and `/admin`. Django session timeout is also 30 minutes (`SESSION_COOKIE_AGE = 1800`, `SESSION_SAVE_EVERY_REQUEST = True`).
- **Rate limiting & lockout**: `LoginThrottle` (10/min per email), `LoginAddressThrottle` (30/min per IP). Account locks after 5 wrong passwords for 15 minutes and creates an unread Super Admin `Notification` (plus email when SMTP is set).
- **Mandatory password change**: Newly created/reset staff accounts start with `mustChangePassword = true`. Every API endpoint except `POST /api/staff/password/` returns 403 until changed.
- **No internal data leakage**: Public endpoints never return drafts, `IN_REVIEW`, `NEEDS_INFO`, scheduled stories, submissions, media assets, audit logs, or notifications.
- **EXIF/GPS stripping**: Uploaded photos are cleaned before saving public copies; originals remain in private storage behind 10-minute signed download links.
- **Alt text enforcement**: Publishing requires non-empty `imageAlt` on both frontend and backend.
