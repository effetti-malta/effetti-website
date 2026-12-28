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

/* ── FILTER BY TYPE OF EVENT. Links such as /past-projects/#weddings open with that filter on ── */
(function() {
  const box = document.getElementById('filters'); if (!box) return; box.hidden = false;
  const buttons = [...box.querySelectorAll('button')], years = [...document.querySelectorAll('.year')], said = document.getElementById('filterStatus');
  function pick(type) {
    const b = buttons.find(x => x.dataset.type === type) || buttons[0]; type = b.dataset.type; let total = 0;
    buttons.forEach(x => x.setAttribute('aria-pressed', x === b));
    years.forEach((y, i) => {
      let n = 0; y.querySelectorAll('li').forEach(li => { li.hidden = !!type && !li.dataset.types.split(' ').includes(type); if (!li.hidden) n++; });
      y.hidden = !n; total += n; y.querySelector('.n').textContent = n + (n === 1 ? ' event' : ' events'); y.open = type ? true : i === 0;
    });
    said.textContent = total + (total === 1 ? ' event shown' : ' events shown');
  }
  box.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; pick(b.dataset.type); history.replaceState(null, '', b.dataset.type ? '#' + b.dataset.type : location.pathname); });
  function fromLink() { const t = location.hash.slice(1); if (buttons.some(b => t && b.dataset.type === t)) { pick(t); document.getElementById('all-events').scrollIntoView(); } }
  addEventListener('hashchange', fromLink); fromLink();
})();
