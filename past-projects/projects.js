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

/* ── HIGHLIGHTS ON PHONES: "hl-swipe" (side by side) or "hl-scroll" (one photo in place, changed by scrolling).
   Laptops, and phones set to reduce motion, keep the plain layout ── */
(function() {
  const box = document.getElementById('highlights'); if (!box) return;
  const grid = box.querySelector('.hl-grid'), items = [...grid.children], phone = matchMedia('(max-width:768px)'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const run = document.createElement('div'), pin = document.createElement('div'), steps = document.createElement('div'), beam = document.createElement('div');
  run.className = 'hl-run'; pin.className = 'hl-pin'; steps.className = 'hl-steps'; beam.className = 'hl-beam';
  steps.innerHTML = '<i></i>'.repeat(items.length); steps.setAttribute('aria-hidden', 'true'); beam.setAttribute('aria-hidden', 'true');
  grid.before(run); run.append(pin); pin.append(grid, steps);
  const cut = x => Math.min(1, Math.max(0, x)), soft = x => { x = cut(x); return x * x * (3 - 2 * x); }, put = (el, k, v) => el.style.setProperty(k, v.toFixed(3));
  let mode = '', waiting = false;
  function draw() {
    waiting = false;
    if (mode === 'swipe') {
      const mid = grid.scrollLeft + grid.clientWidth / 2, first = items[0].offsetLeft + items[0].offsetWidth / 2, gap = items[1].offsetLeft - items[0].offsetLeft, at = (mid - first) / gap;
      items.forEach((li, i) => { const d = Math.max(-1, Math.min(1, i - at)); put(li, '--d', d); put(li, '--a', Math.abs(d)); put(steps.children[i], '--f', cut(at - i + 1)); });
    } else if (mode === 'scroll') {
      const step = (run.offsetHeight - pin.offsetHeight) / (items.length - .6), at = cut((74 - run.getBoundingClientRect().top) / (run.offsetHeight - pin.offsetHeight)) * (run.offsetHeight - pin.offsetHeight) / step;
      let now = 0, wipe = 0;                                    // each photo holds for a moment, then the next is swept in
      items.forEach((li, i) => { const r = i ? soft((at - i + 1 - .42) / .55) : 1; put(li, '--w', r * 126); if (i && r > 0 && r < 1) wipe = r; if (r > .5) now = i; });
      items.forEach((li, i) => { const r = i ? soft((at - i + 1 - .42) / .55) : 1, next = i < items.length - 1 ? soft((at - i - .42) / .55) : 0; put(li, '--t', Math.min(cut((r - .55) / .4), cut((.45 - next) / .4))); li.classList.toggle('now', i === now); put(steps.children[i], '--f', i < now ? 1 : i === now ? cut(at - i + .58) : 0); });
      put(beam, '--w', wipe * 126); put(beam, '--o', wipe ? Math.min(1, wipe * 6, (1 - wipe) * 6) : 0);
    }
  }
  const ask = () => { if (!waiting && mode) { waiting = true; requestAnimationFrame(draw); } };
  function start() {
    mode = phone.matches && !calm.matches ? (box.classList.contains('hl-scroll') ? 'scroll' : box.classList.contains('hl-swipe') ? 'swipe' : '') : '';
    box.classList.toggle('live', !!mode); if (mode === 'scroll') grid.append(beam); else beam.remove(); ask();
  }
  window.EffettiHighlights = start;
  grid.addEventListener('scroll', ask, { passive:true }); addEventListener('scroll', () => { if (mode === 'scroll') ask(); }, { passive:true }); addEventListener('resize', ask);
  phone.addEventListener('change', start); start();
})();
