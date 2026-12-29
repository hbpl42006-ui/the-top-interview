# Reader submissions: audit and changes

Checked on 29 December 2026, before any code was changed. Branch: `submissions-review-workflow`, built on `admin-cms-improvements`.

## What we found

| Question | Answer |
| --- | --- |
| Where are the files? | Django sent them to Cloudinary, folder `the-top-interview/submissions`. Nothing is on the server's disk or in a storage bucket. |
| Are they public? | Yes. A file could be opened by anyone with its link as soon as it was sent, before any review. |
| Is the camera's place and date (EXIF, GPS) kept? | Yes, files were stored exactly as sent. The 6 files we looked at contained no GPS data. |
| How did a submission reach the website? | An editor picked "Show on website" and the reader's raw text and file appeared at once. No checks were needed. |
| How many exist? | 10 on the live site: 6 waiting, 4 shown publicly. |

### Risks

1. Raw text and files could become public without any fact check. This includes claims about people.
2. Files were public from the first second and could reveal where a sender lives.
3. No reason was stored when something was rejected, and there was no record of who opened a file.
4. Junk was mixed with real news. All 6 waiting entries look like test or junk messages.
5. Only one file per message, no minimum text length, no trap for robots, no duplicate check.
6. The Django admin could change the status directly and showed contact details.
7. No email, SMS or virus scan service is set up. The project has no Redis or Celery, so nothing runs on a timer.

## What changed

**Private files.** New files are stored in a private folder on the API server (`PRIVATE_MEDIA_ROOT`). They open only through signed links that stop working after 10 minutes. The original is never changed. A second copy without camera details is made for viewing and publishing. MP4 videos keep their picture and sound; only the notes inside the file are blanked.

**Review.** New, Needs info, Under review, Verified, Rejected, Published. The server allows only the next correct step and logs each one with the person and time. Published is set only when the article made from the submission is live. If that article is taken down, the submission returns to Verified.

| From | To |
| --- | --- |
| New | Under review, Needs info, Rejected |
| Needs info | Under review, Rejected |
| Under review | Verified, Needs info, Rejected |
| Verified | Under review, Rejected, and Published through the article |
| Rejected | Under review |

**Checklist.** Four points are needed before Verified. If a named person or an organisation is accused, "Right of reply sought" and "Reviewed by senior editor" are needed too. The server blocks publishing without them. This is an editorial review, not legal advice.

**Who can do what.**

| | Reporter | Moderator | Editor | Admin, Super Admin |
| --- | --- | --- | --- | --- |
| Sees | Only what is assigned to them | All | All | All |
| Contact details, original files, camera details | No | No | Yes | Yes |
| Asks the sender, ticks basic checks | Yes | Yes | Yes | Yes |
| Rejects | No | Yes | Yes | Yes |
| Verifies, assigns, creates the article | No | No | Yes | Yes |
| Ticks "Reviewed by senior editor" | No | No | No | Yes |

**Hints, never decisions.** Very short text, repeated letters, random letters, repeats from the same connection in 24 hours, empty files and robot entries go to "Likely spam". Similar text or the same file shows "Possible duplicate". Nothing is rejected automatically.

**Public side.** The public API no longer returns submissions at all. The website shows only articles. The sender's name appears only if they agreed to it, otherwise "Citizen reporter".

## Existing data

Migrations: `submissions/0002_review_workflow` (new fields and tables) and `submissions/0003_old_statuses` (data). They can be undone, and no row is deleted.

| Old status | New status |
| --- | --- |
| PENDING | New (junk shows under Likely spam) |
| REVIEWED | Under review |
| PUBLISHED | Under review, with the note "Was public before checks" |
| REJECTED | Rejected, reason Other. The 90 days start on the day of the migration |

The old status is kept in `oldStatus`. Old files stay on their public Cloudinary links until this is run once after the deploy:

```
python manage.py secure_old_media                          # only lists them
python manage.py secure_old_media --apply --delete-public  # moves them and removes the public copies
```

## Before going live

1. Set `PRIVATE_MEDIA_ROOT` to a folder outside the code and the web root, and include it in backups. Check the free disk space.
2. Allow uploads of at least 26 MB in nginx (`client_max_body_size 26m`).
3. Run `python manage.py tidy_submissions` once a day with cron. It deletes the files of submissions rejected 90 days ago, unless "Keep the files for legal reasons" is ticked.
4. Optional: `EMAIL_HOST` and the other email settings. Without them, editors send the message with a ready WhatsApp link.
5. Optional: ClamAV (`CLAMAV_HOST`). Without it, each file shows "Not checked for viruses".

## Known limits

- SMS is not built, because no provider is chosen. WhatsApp or email is used.
- A message without a photo or video cannot become Verified. The sender can add one through the private reply link.
- A scheduled article's photos are copied to Cloudinary when it is scheduled, not when it goes live.
- Videos in formats other than MP4 are refused. Some phones record another format.
- Deleting an article does not delete the public copies of its photos on Cloudinary.
