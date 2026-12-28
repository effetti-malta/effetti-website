#!/usr/bin/env python3
"""Builds everything about past events from one list: past-projects/events.json

    python3 tools/build_projects.py          (needs Pillow, for the small photos)

It writes: the list on past-projects/index.html, one page per event (past-projects/<slug>/index.html),
the four event cards on the homepage, 404.html (page not found), small photos (images/past-projects/small/) and sitemap.xml.

To add an event: save the photo as images/past-projects/<slug>.webp (max 1280px wide), add the event to
events.json (any position, they are sorted by month) and run this. "highlights" holds six slugs, in order;
the first four also show on the homepage. "main" holds the three events each year shows before
"See all" is pressed; a year that is not listed there shows its newest three. All text is plain HTML, because AI crawlers do not run JavaScript.
"""
import datetime, html, json, os, re
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = 'https://effetti.mt'
P = lambda *a: os.path.join(ROOT, *a)
read = lambda f: open(P(f), encoding='utf-8').read()
def write(f, s):
    os.makedirs(os.path.dirname(P(f)), exist_ok=True)
    open(P(f), 'w', encoding='utf-8').write(s)
e = lambda s: html.escape(s, quote=True)
MONTHS = 'January February March April May June July August September October November December'.split()
when = lambda ev: f"{MONTHS[int(ev['month'][5:]) - 1]} {ev['month'][:4]}"
tid = lambda t: t.lower().replace(' ', '-')
url = lambda ev: f"/past-projects/{ev['slug']}/"
# every type an event can have; the filter buttons are only those in "types" in events.json (no Public events: Kyle, 28 Dec 2026)
SINGLE = {'Weddings': 'Wedding', 'Parties': 'Party', 'Corporate': 'Corporate', 'Public events': 'Public event'}

NAMES = {'Audio': 'sound', 'DJ Equipment': 'DJ equipment', 'Live Bands': 'live band setup'}
def supplied(ev):                                               # "supplied" in events.json wins over the service tags
    t = ev.get('supplied') or ', '.join(NAMES.get(x, x.replace(' & ', ' and ').lower()) for x in ev['services'])
    return t[0].upper() + t[1:]

data = json.loads(read('past-projects/events.json'))
events = sorted(data['events'], key=lambda x: x['month'], reverse=True)      # newest first; same month keeps its order
by = {x['slug']: x for x in events}
assert len(by) == len(events), 'two events share a slug'
assert len(data['highlights']) == 6, 'there must be exactly six highlights'
high = [by[s] for s in data['highlights']]
for ev in events:
    assert '—' not in json.dumps(ev, ensure_ascii=False), 'no em dashes: ' + ev['slug']
    assert ev['types'] and all(t in SINGLE for t in ev['types']), 'unknown type: ' + ev['slug']

# ---------- photos ----------
def photo(p):
    if 'w' not in p:
        im = Image.open(P('images/past-projects', p['file'])); p['w'], p['h'] = im.size
        assert im.width <= 1500, 'photo too large: ' + p['file']
        small = P('images/past-projects/small', p['file'])
        if not os.path.exists(small):
            os.makedirs(os.path.dirname(small), exist_ok=True); im = im.convert('RGB'); im.thumbnail((640, 860), Image.LANCZOS); im.save(small, quality=78, method=6)
        p['sw'] = Image.open(small).width
    return p
def img(p, sizes, lazy=True, alt=None):
    photo(p); f = '/images/past-projects/'
    return (f'<img src="{f}{p["file"]}" srcset="{f}small/{p["file"]} {p["sw"]}w, {f}{p["file"]} {p["w"]}w" sizes="{sizes}" width="{p["w"]}" height="{p["h"]}" '
            f'alt="{e(p["alt"] if alt is None else alt)}" ' + ('loading="lazy" decoding="async">' if lazy else 'fetchpriority="high">'))

GO = '<span class="go">See event <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg></span>'
def card(ev, level):
    types = ' '.join(tid(t) for t in ev['types'])
    return f'''        <li data-types="{types}"><a class="ev" href="{url(ev)}">
          {img(ev['photos'][0], '(max-width:768px) 92vw, 350px')}
          <div class="ev-body"><{level} class="ev-title">{e(ev['title'])}</{level}><p class="ev-where">{e(ev['venue'])}<br>{when(ev)}</p>{GO}</div>
        </a></li>
'''

def glow(p):                                                    # the photo's strongest colour on its left and right side, for the light behind the phone highlights
    import colorsys
    im = Image.open(P('images/past-projects/small', p['file'])).convert('RGB').resize((32, 18), Image.BOX); out = []
    for x0 in (0, 16):
        best = max((im.getpixel((x, y)) for x in range(x0, x0 + 16) for y in range(18)), key=lambda c: (lambda h, s, v: s * v)(*colorsys.rgb_to_hsv(*(k / 255 for k in c))))
        h, sat, v = colorsys.rgb_to_hsv(*(k / 255 for k in best)); out.append('#%02x%02x%02x' % tuple(round(k * 255) for k in colorsys.hsv_to_rgb(h, min(sat, .72), max(v, .8))))
    return f'--c1:{out[0]};--c2:{out[1]}'

# ---------- list page ----------
out = '''  <section class="wrap highlights" id="highlights" aria-labelledby="hl">
    <h2 class="h2" id="hl">Highlights</h2>
    <p class="lead">Six of our best setups across Malta, from a warehouse party for 1,500 people to a wedding in Valletta.</p>
    <ol class="hl-grid">
'''
for n, ev in enumerate(high):
    photo(ev['photos'][0]); out += f'''      <li style="{glow(ev['photos'][0])}"><a class="hl" href="{url(ev)}">
        {img(ev['photos'][0], '(max-width:768px) 80vw, ' + ('980px' if n == 0 else '480px'))}
        <div class="hl-text"><p class="hl-type">{SINGLE[ev['types'][0]]}</p><h3>{e(ev['title'])}</h3><p class="hl-where">{e(ev['venue'])}, {when(ev)}</p>{GO}</div>
      </a></li>
'''
out += f'''    </ol>
  </section>

  <section class="wrap all" id="all-events" aria-labelledby="all">
    <h2 class="h2" id="all">All events</h2>
    <div class="filters" id="filters" role="group" aria-label="Type of event" hidden>
      <button type="button" data-type="" aria-pressed="true">All</button>
'''
for t in data['types']:
    n = sum(t in ev['types'] for ev in events)
    if n: out += f'      <button type="button" data-type="{tid(t)}" aria-pressed="false">{t}</button>\n'
out += '    </div>\n    <p id="filterStatus" role="status" style="position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden"></p>\n'
years = sorted({ev['month'][:4] for ev in events}, reverse=True)
for y in years:
    l = [ev for ev in events if ev['month'][:4] == y]
    first = [by[x] for x in data.get('main', {}).get(y, [])] or l[:3]
    assert len(first) <= 3 and all(x in l for x in first), 'check "main" for ' + y
    l = first + [x for x in l if x not in first]
    out += f'''    <section class="year" id="events-{y}" aria-labelledby="y{y}">
      <h3 id="y{y}">{y}</h3>
      <ul class="ev-list">
{''.join(card(ev, 'h4') for ev in l)}      </ul>
      <button type="button" class="see-all" aria-expanded="false" data-year="{y}" hidden><span>See all {y} events</span><i></i></button>
    </section>
'''
out += '  </section>\n'

def fill(page, name, new):
    a, b = f'<!-- BUILD:{name} -->', f'<!-- /BUILD:{name} -->'
    assert page.count(a) == 1 and page.count(b) == 1, name
    return page[:page.index(a) + len(a)] + '\n' + new + '  ' + page[page.index(b):]
LD = lambda d: '<script type="application/ld+json">\n' + json.dumps(d, ensure_ascii=False, indent=1).replace('</', '<\\/') + '\n</script>\n'
ORG = {'@type': 'Organization', '@id': SITE + '/#business', 'name': 'Effetti Malta', 'url': SITE + '/', 'logo': {'@type': 'ImageObject', 'url': SITE + '/images/logos/favicon-512x512.png'}}
crumbs = lambda *l: {'@type': 'BreadcrumbList', 'itemListElement': [{'@type': 'ListItem', 'position': i + 1, 'name': n, 'item': SITE + u} for i, (n, u) in enumerate(l)]}

page = fill(read('past-projects/index.html'), 'events', out)
page = fill(page, 'schema', LD({'@context': 'https://schema.org', '@graph': [
    {'@type': 'CollectionPage', '@id': SITE + '/past-projects/', 'url': SITE + '/past-projects/', 'name': 'Past projects by Effetti Malta', 'inLanguage': 'en', 'publisher': ORG,
     'mainEntity': {'@type': 'ItemList', 'numberOfItems': len(events), 'itemListElement': [{'@type': 'ListItem', 'position': i + 1, 'url': SITE + url(ev), 'name': ev['page_title']} for i, ev in enumerate(events)]}},
    crumbs(('Home', '/'), ('Past projects', '/past-projects/'))]}))
write('past-projects/index.html', page)

# ---------- one page per event: same menu, background and footer as the list page ----------
between = lambda s, a, b: s[s.index(a):s.index(b)]
HEAD, TOP, FOOT = between(page, '<!DOCTYPE', '<!-- Primary SEO -->'), between(page, '<body>', '<div class="projects-page">'), between(page, '<!-- Footer -->', '<script src="/past-projects/stage.js">')
TAIL = '<script src="/past-projects/projects.js' + page.split('<script src="/past-projects/projects.js', 1)[1]
FONTS = between(page, '<link rel="preconnect" href="https://fonts.googleapis.com">', '</head>')
BUTTON = '''<a href="/contact/" class="cta-btn"><span class="spot-edge"></span><span class="spot-pool"></span>
        <span class="spot-text">Get in touch</span>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg></a>'''
for ev in events:
    shots = [photo(p) for p in ev['photos']]; main = shots[0]; tall = main['h'] > main['w']; t = ev['types'][0]; link = SITE + url(ev)
    title = f"{ev['page_title']} | Effetti Malta"
    services = supplied(ev)
    desc = ''                                                   # for Google: whole sentences of the story, up to about 165 letters
    for part in re.split(r'(?<=[.!?]) ', ev['story']):
        if desc and len(desc) + len(part) > 165: break
        desc = (desc + ' ' + part).strip()
    if len(desc) < 115: desc += f" Effetti Malta supplied {services if services.startswith('DJ') else services[0].lower() + services[1:]}. {ev['venue']}, {when(ev)}."
    more = sorted((x for x in events if x is not ev and t in x['types']), key=lambda x: x not in high)[:3]
    if len(more) < 3: more += [x for x in high if x is not ev and x not in more][:3 - len(more)]
    same = all(t in x['types'] for x in more)
    ld = {'@context': 'https://schema.org', '@graph': [
        {'@type': 'Article', '@id': link + '#article', 'headline': ev['page_title'], 'description': desc, 'url': link, 'mainEntityOfPage': link, 'inLanguage': 'en',
         'image': [SITE + '/images/past-projects/' + p['file'] for p in shots], 'temporalCoverage': ev['month'], 'contentLocation': {'@type': 'Place', 'name': ev['venue'], 'address': {'@type': 'PostalAddress', 'addressCountry': 'MT'}},
         'articleSection': t, 'keywords': ev['services'], 'author': ORG, 'publisher': ORG},
        crumbs(('Home', '/'), ('Past projects', '/past-projects/'), (ev['title'], url(ev)))]}
    facts = [('Type of event', f'<a href="/past-projects/#{tid(t)}" style="color:inherit">{SINGLE[t]}</a>' if t in data['types'] else SINGLE[t]), ('Date', when(ev)), ('Venue', e(ev['venue'])), ('Client', e('Private client' if ev['client'] == 'Private' else ev['client'])), ('We supplied', e(services))]
    kind = 'two' if len(shots) > 1 and tall else 'pair' if len(shots) > 1 else 'tall' if tall else ''
    pics = ''.join('      ' + img(p, '(max-width:768px) ' + ('50vw' if kind == 'two' else '100vw') + (', 425px' if kind == 'two' else ', 531px' if kind == 'pair' else ', 560px' if tall else ', 1072px'), lazy=i > 0) + '\n' for i, p in enumerate(shots))
    write(f"past-projects/{ev['slug']}/index.html", f'''{HEAD}<!-- Built from past-projects/events.json by tools/build_projects.py. Edit those, not this file. -->
  <title>{e(title)}</title>
  <meta name="description" content="{e(desc)}">
  <meta name="robots" content="index, follow, max-image-preview:large">
  <link rel="canonical" href="{link}">
  <meta property="og:type" content="article">
  <meta property="og:url" content="{link}">
  <meta property="og:title" content="{e(title)}">
  <meta property="og:description" content="{e(desc)}">
  <meta property="og:image" content="{SITE}/images/past-projects/{main['file']}">
  <meta property="og:image:width" content="{main['w']}">
  <meta property="og:image:height" content="{main['h']}">
  <meta property="og:image:alt" content="{e(main['alt'])}">
  <meta property="og:site_name" content="Effetti Malta">
  <meta property="og:locale" content="en_MT">
  <meta name="twitter:card" content="summary_large_image">
  {LD(ld)}
  {FONTS}</head>
{TOP}<main class="wrap event">
  <p class="crumbs"><a href="/past-projects/">Past projects</a>{f' / <a href="/past-projects/#{tid(t)}">{t}</a>' if t in data['types'] else ''}</p>
  <article>
    <h1>{e(ev['title'])}</h1>
    <p class="event-when">{e(ev['venue'])}, {when(ev)}</p>
    <div class="shots {kind}">
{pics}    </div>
    <div class="event-body">
      <div><h2>The event</h2><p class="event-story">{e(ev['story'])}</p></div>
      <div><h2>At a glance</h2><dl class="facts">{''.join(f'<div><dt>{a}</dt><dd>{b}</dd></div>' for a, b in facts)}</dl></div>
    </div>
  </article>
  <section class="ask">
    <h2 class="h2">Planning something similar?</h2>
    <p class="lead">Tell us about your event and we will put together the right setup for it.</p>
    {BUTTON}
  </section>
  <section class="more">
    <h2 class="h2">{'More ' + t.lower() if same and t != 'Corporate' else 'More corporate events' if same else 'More of our work'}</h2>
    <ul class="ev-list">
{''.join(card(x, 'h3') for x in more)}    </ul>
  </section>
</main>

{FOOT}{TAIL}''')
keep = set(by) ; base = P('past-projects')
for d in os.listdir(base):
    if os.path.isdir(os.path.join(base, d)) and d not in keep: print('No longer in events.json, delete by hand if wanted: past-projects/' + d)

# ---------- "page not found": GitHub Pages shows 404.html for any address that does not exist ----------
write('404.html', f'''{HEAD}<!-- Built by tools/build_projects.py, so the menu and footer match the other pages. Edit the text there. -->
  <title>Page not found | Effetti Malta</title>
  <meta name="robots" content="noindex">
  {FONTS}</head>
{TOP.replace(' class="active"', '')}<main class="wrap event lost">
  <p class="event-when">Page not found</p>
  <h1>This page missed its cue.</h1>
  <p class="lead">The link may be mistyped, or the page may have moved. Everything else is running as planned.</p>
  {BUTTON.replace('/contact/', '/').replace('Get in touch', 'Back to homepage')}
  <p class="lost-links"><a href="/past-projects/">See past projects</a><a href="/contact/">Contact us</a></p>
</main>

{FOOT}{TAIL}''')

# ---------- homepage: the first four highlights ----------
# the cards open the Past Projects page, not the single event (Kyle, 28 Dec 2026)
out = ''
for n, ev in enumerate(high[:4]):
    s = supplied(ev)
    out += f'''      <a href="/past-projects/" class="work-card reveal{f' reveal-delay-{n}' if n else ''}">
        {img(ev['photos'][0], '(max-width:768px) 100vw, 600px')}
        <div class="work-card-overlay"></div>
        <div class="work-card-arrow"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg></div>
        <div class="work-card-info">
          <div class="work-card-tag">{SINGLE[ev['types'][0]]} · {when(ev)}</div>
          <div class="work-card-title">{e(ev['title'])}</div>
          <div class="work-card-sub">{e(ev['venue'])} · {e(s)}</div>
        </div>
      </a>
'''
write('index.html', fill(read('index.html'), 'work', out))

# ---------- sitemap: a page's date only moves when its text does ----------
old = dict(re.findall(r'<loc>(.*?)</loc>\s*<lastmod>(.*?)</lastmod>', read('sitemap.xml'))); seen_f = 'tools/sitemap-dates.json'
seen = json.loads(read(seen_f)) if os.path.exists(P(seen_f)) else {}; today = datetime.date.today().isoformat(); import hashlib
rows = [('/', 'index.html', '1.0'), ('/about/', 'about/index.html', '0.8'), ('/past-projects/', 'past-projects/index.html', '0.9'), ('/contact/', 'contact/index.html', '0.8')] + [(url(ev), f"past-projects/{ev['slug']}/index.html", '0.7') for ev in events]
xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
for u, f, pr in rows:
    body = re.sub(r'<(script|style)\b.*?</\1>', '', read(f), flags=re.S); mark = hashlib.sha1(body.encode()).hexdigest()[:12]
    if seen.get(u, [''])[0] != mark: seen[u] = [mark, today if u in seen or u not in ('/about/', '/contact/') else old.get(SITE + u, today)]
    xml += f'  <url>\n    <loc>{SITE}{u}</loc>\n    <lastmod>{seen[u][1]}</lastmod>\n    <priority>{pr}</priority>\n  </url>\n'
write('sitemap.xml', xml + '</urlset>\n'); write(seen_f, json.dumps({u: seen[u] for u, _, _ in rows}, indent=1))
print(f'{len(events)} events, {len(high)} highlights, {len(rows)} pages in the sitemap')
