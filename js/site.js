/* Tebibu Solomon · site behaviour shared by every page
   1. Page transition: five columns rise with slanted edges in the target project's colour,
      staggered by distance from where you clicked (same language as the index column gallery),
      then the next page opens and the columns fold away, far ones first.
   2. Reveal on scroll (.rv).  3. Films load near the viewport and play only while visible. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const N = 5, DUR = 760, STAG = 70, SLANT = .2;
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const root = document.documentElement;
  let wipe = document.querySelector('.wipe');
  if (!wipe) { wipe = document.createElement('div'); wipe.className = 'wipe'; document.body.prepend(wipe); }

  function paint(p, origin) {
    const W = innerWidth, H = innerHeight, vertical = W > 760;
    const len = vertical ? H : W, span = (vertical ? W : H) / N, pts = [];
    for (let i = 0; i < N; i++) {
      const base = len * p[i], A = SLANT * len * Math.sin(Math.PI * p[i]);
      let e0 = i < origin ? base - A / 2 : i > origin ? base + A / 2 : base - A / 2;
      let e1 = i < origin ? base + A / 2 : i > origin ? base - A / 2 : base + A / 2;
      e0 = Math.max(0, Math.min(len, e0)); e1 = Math.max(0, Math.min(len, e1));
      const s0 = i * span, s1 = (i + 1) * span;
      if (vertical) pts.push(`${s0}px ${H - e0}px`, `${s1}px ${H - e1}px`);
      else pts.push(`${e0}px ${s0}px`, `${e1}px ${s1}px`);
    }
    wipe.style.clipPath = vertical ? `polygon(0px ${H}px,${pts.join(',')},${W}px ${H}px)` : `polygon(0px 0px,${pts.join(',')},0px ${H}px)`;
  }
  function run(cover, origin, done) {
    if (reduce) { paint(Array(N).fill(cover ? 1 : 0), origin); done && done(); return; }
    const t0 = performance.now(), far = Math.max(origin, N - 1 - origin);
    const delay = c => cover ? Math.abs(c - origin) * STAG : (far - Math.abs(c - origin)) * STAG * .8;
    const total = DUR + far * STAG;
    (function f(now) {
      const p = [];
      for (let c = 0; c < N; c++) { const k = Math.min(1, Math.max(0, (now - t0 - delay(c)) / DUR)); p.push(cover ? ease(k) : 1 - ease(k)); }
      paint(p, origin);
      if (now - t0 < total) requestAnimationFrame(f); else done && done();
    })(t0);
  }

  // incoming: a previous page left a wipe; fold it away
  let incoming = null;
  try { incoming = JSON.parse(sessionStorage.getItem('wipe')); sessionStorage.removeItem('wipe'); } catch (e) {}
  if (incoming) {
    root.style.setProperty('--w', incoming.color);
    paint(Array(N).fill(1), incoming.origin);
    root.classList.remove('wiping');
    const go = () => requestAnimationFrame(() => run(false, incoming.origin));
    document.fonts && document.fonts.ready ? document.fonts.ready.then(go) : go();
  }
  addEventListener('pageshow', e => { if (e.persisted) paint(Array(N).fill(0), 2); });

  // outgoing: any link with data-wipe="<colour>"
  document.addEventListener('click', e => {
    const a = e.target.closest('a[data-wipe]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || a.target === '_blank') return;
    e.preventDefault();
    const x = e.clientX || innerWidth / 2, y = e.clientY || innerHeight / 2;
    const origin = Math.min(N - 1, Math.floor((innerWidth > 760 ? x / innerWidth : y / innerHeight) * N));
    const color = a.dataset.wipe;
    root.style.setProperty('--w', color);
    try { sessionStorage.setItem('wipe', JSON.stringify({ color, origin })); } catch (err) {}
    run(true, origin, () => { location.href = a.href; });
  });

  // reveal on scroll
  const rv = document.querySelectorAll('.rv');
  if ('IntersectionObserver' in window && !reduce) {
    const io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { rootMargin: '0px 0px -8% 0px' });
    rv.forEach(el => io.observe(el));
  } else rv.forEach(el => el.classList.add('in'));

  // films: load when near, play only while visible (reduced motion: show the poster, no autoplay)
  const vids = document.querySelectorAll('video[data-src]');
  const near = new IntersectionObserver(es => es.forEach(en => {
    if (!en.isIntersecting) return;
    const v = en.target; v.src = v.dataset.src; v.removeAttribute('data-src'); v.load(); near.unobserve(v);
  }), { rootMargin: '400px 0px' });
  const vis = new IntersectionObserver(es => es.forEach(en => {
    const v = en.target;
    if (en.isIntersecting && !reduce) v.play().catch(() => {}); else v.pause();
  }), { threshold: .2 });
  vids.forEach(v => { near.observe(v); vis.observe(v); });
  document.querySelectorAll('video[autoplay]').forEach(v => { if (reduce) { v.removeAttribute('autoplay'); v.pause(); } else vis.observe(v); });
})();
