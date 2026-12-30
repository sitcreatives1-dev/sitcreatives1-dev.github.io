/* Tebibu Solomon · behaviour shared by every page
   1. Page transition: five columns rise with slanted edges in the target project's colour, staggered from the click point.
   2. Reveals.  3. Films load near the viewport and play only while visible.
   4. Small scene helpers used by the case pages: data-steps, data-pick, data-scrub, data-pan, data-compare. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const N = 5, DUR = 760, STAG = 70, SLANT = .2;
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const root = document.documentElement, $$ = (s, e = document) => [...e.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const store = { get() { if (window.__wipe) return window.__wipe; try { const v = JSON.parse(sessionStorage.getItem('wipe')); sessionStorage.removeItem('wipe'); return v; } catch (e) { return null; } },
    set(v) { try { sessionStorage.setItem('wipe', JSON.stringify(v)); } catch (e) {} } };

  /* ---------- 1 · page transition ---------- */
  const wipe = document.querySelector('.wipe');
  function paint(p, origin) {
    const W = innerWidth, H = innerHeight, vertical = W > 760;
    const len = vertical ? H : W, span = (vertical ? W : H) / N, pts = [];
    for (let i = 0; i < N; i++) {
      const base = len * p[i], A = SLANT * len * Math.sin(Math.PI * p[i]), s = i > origin ? 1 : -1;
      const e0 = clamp(base + s * A / 2, 0, len), e1 = clamp(base - s * A / 2, 0, len), s0 = i * span, s1 = s0 + span;
      if (vertical) pts.push(`${s0}px ${H - e0}px`, `${s1}px ${H - e1}px`); else pts.push(`${e0}px ${s0}px`, `${e1}px ${s1}px`);
    }
    wipe.style.clipPath = vertical ? `polygon(0px ${H}px,${pts.join(',')},${W}px ${H}px)` : `polygon(0px 0px,${pts.join(',')},0px ${H}px)`;
  }
  // the project view lets the wheel lift the wipe a little before the page changes; run() then carries on from there
  let lifted = Array(N).fill(0);
  window.sitePeek = (v, color) => { root.style.setProperty('--w', color); lifted = lifted.map((_, i) => v * .2 * (1 - .22 * Math.abs(i - 2))); paint(lifted, 2); };
  function run(cover, origin, done) {
    const from = lifted; lifted = Array(N).fill(0);
    if (reduce) { paint(Array(N).fill(cover ? 1 : 0), origin); done && done(); return; }
    const t0 = performance.now(), far = Math.max(origin, N - 1 - origin), total = DUR + far * STAG;
    const delay = c => cover ? Math.abs(c - origin) * STAG : (far - Math.abs(c - origin)) * STAG * .8;
    (function f(now) {
      const p = []; for (let c = 0; c < N; c++) { const k = clamp((now - t0 - delay(c)) / DUR); p.push(cover ? from[c] + (1 - from[c]) * ease(k) : 1 - ease(k)); }
      paint(p, origin); if (now - t0 < total) requestAnimationFrame(f); else done && done();
    })(t0);
  }
  const incoming = store.get();
  if (incoming) {
    root.style.setProperty('--w', incoming.color); paint(Array(N).fill(1), incoming.origin); root.classList.remove('wiping');
    const go = () => requestAnimationFrame(() => run(false, incoming.origin));
    Promise.race([document.fonts ? document.fonts.ready : 0, new Promise(r => setTimeout(r, 900))]).then(go);   // never wait on a slow font
  }
  root.classList.remove('wiping');
  addEventListener('pageshow', e => { if (e.persisted) paint(Array(N).fill(0), 2); });
  document.addEventListener('click', e => {
    const a = e.target.closest('a[data-wipe]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || a.target === '_blank') return;
    e.preventDefault();
    const x = e.clientX || innerWidth / 2, y = e.clientY || innerHeight / 2;
    const origin = clamp(Math.floor((innerWidth > 760 ? x / innerWidth : y / innerHeight) * N), 0, N - 1), color = a.dataset.wipe;
    root.style.setProperty('--w', color); store.set({ color, origin });
    run(true, origin, () => { window.__go ? window.__go(a.getAttribute('href'), { color, origin }) : location.href = a.href; });
  });

  /* ---------- 2 · reveals ---------- */
  const rv = $$('.rise,.up,.draw');
  if (!reduce) { const io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { rootMargin: '0px 0px -10% 0px' });
    // .rise clips its child, not itself: a fully clipped element would only report itself once its last edge is on screen
    rv.forEach(el => io.observe(el)); } else rv.forEach(el => el.classList.add('in'));

  /* ---------- 3 · films ---------- */
  const near = new IntersectionObserver(es => es.forEach(en => { if (!en.isIntersecting) return; const v = en.target; if (v.hasAttribute('data-still')) v.preload = 'auto'; v.src = v.dataset.src; near.unobserve(v); if (v._on && !reduce) v.play().catch(() => {}); }), { rootMargin: '500px 0px' });
  const vis = new IntersectionObserver(es => es.forEach(en => { const v = en.target; v._on = en.isIntersecting; if (v._on && !reduce && v.src) v.play().catch(() => {}); else v.pause(); }), { threshold: .2 });
  $$('video[data-src]').forEach(v => { near.observe(v); if (!v.hasAttribute('data-still')) vis.observe(v); });

  /* ---------- 4 · scenes ---------- */
  // data-steps: the step nearest the middle of the screen sets data-on on the scene
  const scenes = $$('[data-steps]').map(el => ({ el, steps: $$('[data-step]', el), on: -1 }));
  // data-scrub: scroll position drives a film, frame by frame
  const scrubs = $$('[data-scrub]').map(el => ({ el, v: el.querySelector('video'), marks: $$('[data-at]', el), t: 0, busy: false }));
  // data-pan: the section is as tall as its row is long, so scrolling down carries the row sideways
  const pans = reduce ? [] : $$('[data-pan]').map(el => ({ el, t: el.querySelector('.track'), d: 0 }));
  const measure = () => pans.forEach(p => { p.d = Math.max(0, p.t.offsetWidth - innerWidth); p.el.style.height = `calc(100svh + ${p.d}px)`; });
  measure(); addEventListener('resize', measure); document.fonts && document.fonts.ready.then(measure);
  const bar = document.querySelector('.bar'), tones = $$('[data-tone]');
  let last = scrollY, tick = 0;
  function frame() {
    tick = 0; const H = innerHeight, y = scrollY;
    for (const s of scenes) {
      const r = s.el.getBoundingClientRect(); if (r.bottom < -H || r.top > 2 * H) continue;
      const mid = innerWidth > 1024 ? H * .5 : H * .72; let best = 0, d = 1e9;
      s.steps.forEach((st, i) => { const b = st.getBoundingClientRect(), k = Math.abs((b.top + b.bottom) / 2 - mid); if (k < d) { d = k; best = i; } });
      if (best !== s.on) { s.on = best; s.el.dataset.on = best; s.steps.forEach((st, i) => st.classList.toggle('on', i === best)); }
    }
    for (const s of scrubs) {
      const r = s.el.getBoundingClientRect(), k = clamp(-r.top / Math.max(1, r.height - H)); s.k = reduce ? 1 : k;
      s.el.style.setProperty('--k', s.k); s.marks.forEach(m => m.classList.toggle('on', s.k >= +m.dataset.at)); seek(s);
    }
    for (const p of pans) { const r = p.el.getBoundingClientRect(); p.t.style.transform = `translate3d(${-clamp(-r.top, 0, p.d)}px,0,0)`; }
    if (bar) {
      const probe = 34; let tone = '';
      for (const t of tones) { const r = t.getBoundingClientRect(); if (r.top <= probe && r.bottom > probe) tone = t.dataset.tone; }
      bar.classList.toggle('dark', tone === 'dark');
      bar.classList.toggle('solid', y > innerHeight * .6);
      if (Math.abs(y - last) > 6) { bar.classList.toggle('tuck', y > last && y > 120); last = y; }
    }
  }
  function seek(s) {
    const v = s.v; if (!v.duration || s.busy) return;
    const t = clamp(s.k * 1.06) * (v.duration - .05); if (Math.abs(t - v.currentTime) < .02) return;
    s.busy = true; v.currentTime = t;
  }
  scrubs.forEach(s => { s.v.addEventListener('seeked', () => { s.busy = false; seek(s); }); s.v.addEventListener('loadeddata', () => seek(s)); });
  const ask = () => { if (!tick) tick = requestAnimationFrame(frame); };
  addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask); frame();

  // data-pick="name": buttons that switch the state (data-on) of the scene around them
  $$('[data-pick]').forEach(b => b.addEventListener('click', () => {
    const scene = b.closest('[data-scene]'); scene.dataset.on = b.dataset.pick;
    $$('[data-pick]', scene).forEach(o => o.setAttribute('aria-pressed', o === b));
  }));
  // data-compare: drag between two pictures taken from the same spot
  $$('[data-compare]').forEach(el => { const r = el.querySelector('input'), f = () => el.style.setProperty('--x', r.value + '%'); r.addEventListener('input', f); f(); });
})();
