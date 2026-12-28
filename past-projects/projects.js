/* Past Projects: shared by the list page and every event page */
/* ── CURSOR ── */
const cursor = document.getElementById('cursor');
const ring   = document.getElementById('cursorRing');
if (!window.matchMedia('(hover: none) and (pointer: coarse)').matches) {
  let mx=0,my=0,rx=0,ry=0;
  document.addEventListener('mousemove', e => { mx=e.clientX; my=e.clientY; });
  (function animCursor() {
    cursor.style.left=mx+'px'; cursor.style.top=my+'px';
    rx+=(mx-rx)*.12; ry+=(my-ry)*.12;
    ring.style.left=rx+'px'; ring.style.top=ry+'px';
    requestAnimationFrame(animCursor);
  })();
  document.addEventListener('mouseover', e => {
    if (e.target.closest('.cta-btn')) {            // keep the dot off the words, the ring stays
      cursor.style.width='0px'; cursor.style.height='0px';
      ring.style.width='52px'; ring.style.height='52px';
    } else if (e.target.closest('a,button,summary')) {
      cursor.style.width='16px'; cursor.style.height='16px';
      ring.style.width='52px'; ring.style.height='52px';
    } else {
      cursor.style.width='10px'; cursor.style.height='10px';
      ring.style.width='36px'; ring.style.height='36px';
    }
  });
} else {
  cursor.style.display='none';
  ring.style.display='none';
}

/* ── NAV SHRINK ── */
const navEl = document.getElementById('nav');
window.addEventListener('scroll', () => {
  navEl.classList.toggle('scrolled', window.scrollY > 60);
}, { passive:true });

/* ── READING PROGRESS ── */
const progressBar = document.getElementById('readingProgress');
window.addEventListener('scroll', () => {
  const doc = document.documentElement;
  progressBar.style.width = (doc.scrollTop / (doc.scrollHeight - doc.clientHeight) * 100) + '%';
}, { passive:true });

/* ── ORB PARALLAX ── */
const orb1=document.querySelector('.orb-1');
const orb2=document.querySelector('.orb-2');
document.addEventListener('mousemove', e => {
  const x=(e.clientX/window.innerWidth-.5)*30;
  const y=(e.clientY/window.innerHeight-.5)*30;
  if(orb1) orb1.style.transform=`translate(${x*.6}px,${y*.6}px)`;
  if(orb2) orb2.style.transform=`translate(${-x*.4}px,${-y*.4}px)`;
}, { passive:true });

/* ── HAMBURGER ── */
const hamburger = document.getElementById('hamburger');
const mobileMenu = document.getElementById('mobileMenu');
hamburger.addEventListener('click', () => mobileMenu.classList.toggle('open'));
function closeMobile() { mobileMenu.classList.remove('open'); }

/* ── REVEAL ON SCROLL (non-card elements) ── */
const revealObserver = new IntersectionObserver(entries => {
  entries.forEach(e => { if(e.isIntersecting) { e.target.classList.add('visible'); revealObserver.unobserve(e.target); } });
}, { threshold:.1 });
document.querySelectorAll('.reveal').forEach(el => revealObserver.observe(el));

/* ── GET IN TOUCH: the light follows the mouse ── */
document.querySelectorAll('.cta-btn').forEach(b => {
  b.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const r = b.getBoundingClientRect(); b.classList.add('spot-on'); b.style.setProperty('--x', (e.clientX - r.left) / r.width * 100 + '%'); });
  b.addEventListener('pointerleave', () => b.classList.remove('spot-on'));
});

/* ── ALL EVENTS: filter by type; each year shows three until "See all" is pressed.
   Links such as /past-projects/#weddings open with that filter on ── */
(function() {
  const box = document.getElementById('filters'); if (!box) return; box.hidden = false;
  const buttons = [...box.querySelectorAll('button')], years = [...document.querySelectorAll('.year')], said = document.getElementById('filterStatus'), FIRST = 3;
  let type = '';
  function draw(y) {
    const more = y.querySelector('.see-all'), open = more.getAttribute('aria-expanded') === 'true'; let n = 0;
    y.querySelectorAll('li').forEach(li => { const fits = !type || li.dataset.types.split(' ').includes(type); if (fits) n++; li.hidden = !fits || (!open && n > FIRST); });
    const seen = [...y.querySelectorAll('li:not([hidden])')];          // phones: one wide box, then two side by side, and never half a row
    seen.forEach((li, i) => li.classList.toggle('wide', i % 3 === 0 || (i % 3 === 1 && i === seen.length - 1)));
    y.hidden = !n; more.hidden = n <= FIRST; y.classList.add('ready');
    more.querySelector('span').textContent = open ? 'Show fewer' : 'See all ' + more.dataset.year + ' ' + (type ? buttons.find(b => b.dataset.type === type).textContent.toLowerCase() : 'events');
  }
  function pick(t) {
    const b = buttons.find(x => x.dataset.type === t) || buttons[0]; type = b.dataset.type;
    buttons.forEach(x => x.setAttribute('aria-pressed', x === b));
    years.forEach(y => { y.querySelector('.see-all').setAttribute('aria-expanded', false); draw(y); });
    said.textContent = 'Showing ' + (type ? b.textContent.toLowerCase() : 'all events');
  }
  years.forEach(y => { const more = y.querySelector('.see-all'); more.addEventListener('click', () => {
    const open = more.getAttribute('aria-expanded') !== 'true'; more.setAttribute('aria-expanded', open); draw(y); if (!open) y.scrollIntoView();
  }); });
  box.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; pick(b.dataset.type); history.replaceState(null, '', b.dataset.type ? '#' + b.dataset.type : location.pathname); });
  function fromLink() { const t = location.hash.slice(1); if (buttons.some(b => t && b.dataset.type === t)) { pick(t); document.getElementById('all-events').scrollIntoView(); } }
  pick(''); addEventListener('hashchange', fromLink); fromLink();
})();

/* ── HIGHLIGHTS ON PHONES: swipe sideways. The photo in the middle faces you, the ones beside it turn away,
   and the light behind changes to its colours. Laptops keep the plain layout ── */
(function() {
  const box = document.getElementById('highlights'); if (!box) return;
  const grid = box.querySelector('.hl-grid'), items = [...grid.children], phone = matchMedia('(max-width:768px)'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const run = document.createElement('div'), steps = document.createElement('div'), glow = document.createElement('div');
  run.className = 'hl-run'; steps.className = 'hl-steps'; glow.className = 'hl-glow';
  steps.innerHTML = glow.innerHTML = '<i></i>'.repeat(items.length); steps.setAttribute('aria-hidden', 'true'); glow.setAttribute('aria-hidden', 'true');
  items.forEach((li, i) => glow.children[i].style.cssText = li.style.cssText);
  grid.before(run); run.append(glow, grid, steps);
  const hint = document.createElement('span'); hint.className = 'hl-swipe'; hint.setAttribute('aria-hidden', 'true'); hint.innerHTML = 'Swipe<i></i>'; items[0].querySelector('.hl-text').append(hint);
  let peek = 0;                             // 0 to 1: how far the strip leans towards the next photo while it invites a swipe
  const cut = x => Math.min(1, Math.max(0, x)), put = (el, k, v) => el.style.setProperty(k, v.toFixed(3)); let waiting = false;
  function draw() {
    waiting = false; if (!phone.matches) return;
    const step = items[1].offsetLeft - items[0].offsetLeft, at = grid.scrollLeft / step + peek; grid.style.setProperty('--n', (peek * step).toFixed(1));
    items.forEach((li, i) => { const d = Math.max(-1, Math.min(1, i - at)); put(li, '--d', calm ? 0 : d); put(li, '--a', calm ? 0 : Math.abs(d)); put(glow.children[i], '--g', 1 - Math.abs(d)); put(steps.children[i], '--f', cut(at - i + 1)); });
  }
  const ask = () => { if (!waiting) { waiting = true; requestAnimationFrame(draw); } };
  const start = () => { box.classList.toggle('live', phone.matches); ask(); };
  grid.addEventListener('scroll', ask, { passive:true }); addEventListener('resize', ask); phone.addEventListener('change', start); start();

  /* An invitation to swipe: once the highlights are in view and nobody has swiped, the strip leans over to show the next photo and settles back.
     Three times at most, and never again after the first swipe or touch on the strip */
  let left = 3, timer = 0, frame = 0, seen = false, done = false;
  const later = ms => { clearTimeout(timer); if (!done && seen && left) timer = setTimeout(lean, ms); };
  const rest = () => { cancelAnimationFrame(frame); if (peek) { const from = peek, t0 = performance.now(); (function back(now) { const p = Math.min(1, Math.max(0, (now - t0) / 180)); peek = from * (1 - p); draw(); if (p < 1) frame = requestAnimationFrame(back); })(t0); } };
  const stop = () => { if (done) return; done = true; clearTimeout(timer); run.classList.remove('invite'); rest(); };
  const ease = x => x * x * (3 - 2 * x);
  function lean() {
    if (done || !phone.matches || document.hidden) return; left--; let t0 = 0;
    (function go(now) { if (!t0) t0 = now; const t = (now - t0) / 1000;      // out in .7 s, a short stop, back in .8 s
      peek = .22 * (t < .7 ? ease(t / .7) : t < .95 ? 1 : 1 - ease(Math.min(1, (t - .95) / .8))); draw();
      if (t < 1.75) frame = requestAnimationFrame(go); else { peek = 0; draw(); later(4200); } })(performance.now());
  }
  if (phone.matches && 'IntersectionObserver' in window) {
    new IntersectionObserver(e => { seen = e[0].isIntersecting; if (done) return; run.classList.toggle('invite', seen); if (seen) { if (!calm) later(1100); } else { clearTimeout(timer); rest(); } }, { threshold:.6 }).observe(items[0].querySelector('.hl'));
    grid.addEventListener('scroll', () => { if (grid.scrollLeft > 12) stop(); }, { passive:true });
    grid.addEventListener('touchstart', () => { clearTimeout(timer); rest(); later(6000); }, { passive:true });
  }
})();
