# Effetti Malta website — working rules

Static site served by GitHub Pages from `main` (effetti.mt). Anything merged to `main` is live within ~2 minutes.

## Going live (always)
1. Make changes on a separate branch, never directly on `main`.
2. Show Kyle what changed and get his explicit OK before going live.
3. **Before merging, save a backup of the current live site** as a branch named
   `backup/live-before-YYYY-MM-DD` pointing at the current `main` commit.
   (Tag pushes are refused by the session proxy; branches work.)
4. Merge with a normal merge commit (not squash), then check the live site loads with no errors.
5. Tell Kyle the backup branch name. To roll back: reset `main` to that backup branch.

## Kyle's standing preferences
- Never put Kyle's phone number or WhatsApp number on the site.
- Keep Facebook, Instagram and LinkedIn links (LinkedIn: https://www.linkedin.com/company/133864018/).
- Don't change how big things look on the page without asking.
- Ask before doing a batch of changes; list what will change first.

## Images
- Site photos are WebP, max 1280px wide, quality ~80. New photos may be JPEG or WebP; keep them under ~1500px.
- Homepage equipment photos come from the `PHOTOS` list in `index.html` — add new files there.
- Keep `images/logos/og-image.jpg` as JPEG (social link previews) and `Effetti Logo.png` (Google business info).
- Past Projects: when editing the `events` array, also update the plain-text `static-index` list in the same file (it's what Google/AI readers see).
