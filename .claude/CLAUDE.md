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
- Business phone number +356 9976 9494 is on the Contact page and in the homepage's Google business info (Kyle asked for it, 30 Dec 2026; this replaces his earlier "no phone number" rule). Keep it the same as on the Google Business Profile. No WhatsApp link unless he asks.
- Keep Facebook, Instagram and LinkedIn links (LinkedIn: https://www.linkedin.com/company/133864018/).
- Don't change how big things look on the page without asking.
- Ask before doing a batch of changes; list what will change first.

## Images
- Site photos are WebP, max 1280px wide, quality ~80. New photos may be JPEG or WebP; keep them under ~1500px.
- Homepage equipment photos come from the `PHOTOS` list in `index.html` — add new files there.
- Keep `images/logos/og-image.jpg` as JPEG (social link previews) and `Effetti Logo.png` (Google business info).
- **Past Projects is generated.** Everything comes from `past-projects/events.json`: the list page, one page per event, the 4 homepage event cards, small photos and `sitemap.xml`. To add an event: save the photo as `images/past-projects/<slug>.webp` (1280x720, landscape), add the event to `events.json`, run `python3 tools/build_projects.py`, commit everything. Never edit event pages or text between `BUILD` markers by hand. Bump `?v=` on `projects.css` / `projects.js` in `past-projects/index.html` when they change, then rebuild.
- All text must be plain HTML, because ChatGPT's and Claude's crawlers do not run JavaScript.

## Performance lessons (proven on this site)
- **Phone scroll stutter = big blurred, moving backgrounds.** The `.orb` glows (up to 700px, `filter:blur(90px)`, endlessly animated) made About, Contact and Past Projects pause/stutter while scrolling on phones; the homepage (no orbs) was smooth. Fix that worked (Dec 2026): inside `@media (max-width:768px)` set `.orb { filter:none; animation: fade-in only }`. The radial-gradient already looks soft, so the glow looks the same. Laptop keeps the full effect. Don't add new blurred/animated background layers without the same phone override.
- **Headless test browsers can't reproduce this kind of GPU jank**: frame-rate tests looked fine before the fix. Trust Kyle's real-phone check; have him test in a private tab after going live.
- Canvas animations (e.g. Past Projects spotlight) should pause when off screen (IntersectionObserver).
- Homepage phone card animation (slide up 55px, 1.1s fade, threshold .15) is the reference Kyle likes; reuse it for new card lists.
- Images: load below-the-fold photos only when scrolled near (lazy); never guess filenames in JS (causes 404s) — use explicit lists.
- Laptop behaviour is the reference Kyle is happy with: change phone behaviour inside phone-only media queries.

## Reminders for Kyle
- When we next update events, Past Projects, or the Lighting/Effects text and photos: remind Kyle he wants lasers counted as **Effects**, not Lighting.
- Homepage service icons: static, one-colour, simple and professional. No two-tone, no movement (Kyle found that childish). Card text must stay smaller than the 16px intro above it.
- Pages must load quickly for first-time visitors on laptop and phone: check load time after any visual change.
- About page story: written as Effetti ("we"), never about Kyle as founder.
- About page "What drives us": no photos (Kyle, 28 Dec 2026). It is the 3D mixing desk in `about/desk.js`; bump `?v=` in about/index.html when that file changes. The words on its screens must stay pure white and sharp (Kyle, 28 Dec 2026).
- Reds must look like the brand coral `#E8747A` on screen, never pure red (3D lighting shifts colours, so measure a screenshot).
- About page "Where we're headed": level live sound wave drawn in about/index.html, points in a row under it. No firework ending, no text climbing upwards, and keep the original vision wording (Kyle, 28 Dec 2026). On laptop the section holds still while scrolling, and each point's text is grey until the light hits its dot, then white and stays white.
- Homepage top section: real 3D gear in near darkness, drawn by `home/gear.js` (Kyle, 28 Dec 2026). Order: moving heads first, then DJ players, then speakers. Keep it calm: the older points of light with clouds and a moving floor were "too much". Bump `?v=` in index.html when that file changes.
- Phones: keep gaps above and below visuals even and tight; Kyle marks large empty spaces for fixing.
- About page on phones: text must never slide under a photo and get cut off (Kyle disliked it). Pin photo and words together instead, words in a dark see-through box in front of the photo.
- Never use em dashes in site text (Kyle, 28 Dec 2026).
- Past Projects: aim for 3 to 4 events per quarter. Kyle sends a photo, event, venue, month and client. For the 2026 catch-up he said new events can go live without asking, unless a detail is missing. From 2027 he wants this automated.
- "Get in touch" buttons on the homepage: the Spotlight design, 51px high (Kyle, 28 Dec 2026).
- Past Projects layout (Kyle, 28 Dec 2026): 6 highlights (`highlights`), then all events by year, 3 shown per year (`main`, not the highlights) with "See all". Filters by type of event, never by equipment, and no numbers of events. "See event" on every box. Photos and boxes always landscape 16:9. Phones: highlights are swiped sideways, with tilt and a glow in the photo's colours.
- Homepage categories on phones (Kyle, 28 Dec 2026): the "wall". Lighting is open and large to start with, the other five are tiles with a round "+" button so it is obvious they can be pressed. Nothing on top of the photos: names, icons and buttons sit in the strip under each photo. Phone only, laptop stays exactly as it was. Phones download only the first photo of each closed category.
- Homepage event cards open the Past Projects page, not the single event (Kyle, 28 Dec 2026).
- Past Projects highlights on phones: a small "Swipe" beside the event type plus a gentle lean towards the next photo (3 times at most, gone after the first swipe). Never on the photo (Kyle, 28 Dec 2026).
- `home/gear.js` measures the headline to size the gear. Test it by scrolling down fast while the page loads (wrong sizes appeared there once).
- Homepage categories: 3 photos each (Kyle, 28 Dec 2026). Power Distribution has 1 until Kyle sends 2 more. No laser photos under Lighting. Enhancing real photos is welcome (light, sharpness, beams that are really there), but never show lighting that was not there.
- Footer year updates by itself (small script beside `#year` on every page). Nothing to change each January.
- Contact form: every box shows its own message under it when something is wrong (`checks` in contact/index.html). Never let "Send enquiry" fail without saying why (Kyle, 28 Dec 2026).
- `404.html` (page not found) is written by `tools/build_projects.py`. Edit its text there.
- Venue spellings: Maewest (Valletta), Castello Dei Baroni (Wardija), Archbishop's Curia (Floriana).
- The lighting tool is no longer on this website (Kyle, 30 Dec 2026). It lives behind the login: dashboard.effetti.mt/lighting-tool, files in the `effetti-dashboard` repository. The old `weddings.html` price page was removed the same day; prices never go on this public website. Backup: `backup/live-before-2026-12-30`.
- This site stays on GitHub Pages (Kyle, 30 Dec 2026). Do not move it, and do not make this repository private on the free plan: the site would go offline.
