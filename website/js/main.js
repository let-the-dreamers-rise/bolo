/* Bolo site · shared motion: lamp cursor, depth, headline reveals, loops, counts. */
(() => {
  const root = document.documentElement;
  const anim = () => root.classList.contains('anim') && !!window.gsap;
  window.BOLO = { anim };

  /* Loops only run while on screen (.play) */
  const io = new IntersectionObserver(
    (es) => es.forEach((e) => e.target.classList.toggle('play', e.isIntersecting)),
    { rootMargin: '60px' }
  );
  document.querySelectorAll('.card.loop, .toy, .foot, .stage').forEach((el) => io.observe(el));
  const mq = document.querySelector('.marquee');
  new IntersectionObserver(([e]) => mq.classList.toggle('paused', !e.isIntersecting)).observe(mq);

  /* Before / after: the range drives the light's edge */
  const cmp = document.querySelector('.compare');
  const rng = document.getElementById('baRange');
  const setPos = (v) => { cmp.style.setProperty('--pos', v + '%'); cmp.style.setProperty('--posn', v); };
  rng.addEventListener('input', () => setPos(rng.value));
  setPos(rng.value);

  /* Cursor lamp and depth layers */
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduce && matchMedia('(hover: hover)').matches) {
    const lamp = document.querySelector('.lamp');
    const layers = [...document.querySelectorAll('[data-depth]')];
    let x = innerWidth / 2, y = innerHeight / 3, cx = x, cy = y, raf = 0;
    const tick = () => {
      cx += (x - cx) * 0.16; cy += (y - cy) * 0.16;
      lamp.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
      const dx = cx / innerWidth - 0.5, dy = cy / innerHeight - 0.5;
      layers.forEach((l) => {
        const d = +l.dataset.depth;
        l.style.translate = `${(-dx * d * 12).toFixed(2)}px ${(-dy * d * 9).toFixed(2)}px`;
      });
      raf = Math.abs(x - cx) + Math.abs(y - cy) > 0.5 ? requestAnimationFrame(tick) : 0;
    };
    addEventListener('pointermove', (e) => {
      x = e.clientX; y = e.clientY; lamp.classList.add('on');
      if (!raf) raf = requestAnimationFrame(tick);
    }, { passive: true });
    document.addEventListener('pointerleave', () => lamp.classList.remove('on'));
  }

  if (!anim()) { root.classList.remove('anim'); return; }
  gsap.registerPlugin(ScrollTrigger, SplitText);
  const ease = 'expo.out';

  /* Masked line reveals on every headline */
  const splitAll = () => {
    document.querySelectorAll('.split').forEach((h) => {
      SplitText.create(h, {
        type: 'lines', mask: 'lines', linesClass: 'line',
        onSplit(self) {
          h.classList.add('ready');
          return gsap.from(self.lines, {
            yPercent: 115, duration: 1.15, ease, stagger: 0.09,
            scrollTrigger: { trigger: h, start: 'top 88%', once: true },
            onComplete: () => self.revert(),
          });
        },
      });
    });
  };
  const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
  Promise.race([fontsReady, new Promise((r) => setTimeout(r, 1500))]).then(splitAll);
  setTimeout(() => document.querySelectorAll('.split').forEach((h) => h.classList.add('ready')), 3000);

  /* Hero copy (everything but the h1) */
  gsap.fromTo('.hero-copy > :not(h1)', { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 1, ease, stagger: 0.12, delay: 0.35 });

  /* Staggered entrances: lamps catching one after another */
  const rise = '.ba .compare, .card, .toy-box, .stat-row li, .qa details, .close .lede, .close .cta-row, .sub';
  gsap.set(rise, { opacity: 0, y: 36 });
  ScrollTrigger.batch(rise, {
    start: 'top 90%', once: true,
    onEnter: (els) => gsap.to(els, { opacity: 1, y: 0, duration: 0.9, ease, stagger: 0.09, overwrite: true, clearProps: 'transform' }),
  });

  /* Count-ups */
  document.querySelectorAll('.count').forEach((el) => {
    const to = +el.dataset.to, o = { v: 0 };
    el.textContent = '0';
    ScrollTrigger.create({
      trigger: el, start: 'top 90%', once: true,
      onEnter: () => gsap.to(o, {
        v: to, duration: to ? 1.6 : 0.6, ease: 'power3.out',
        onUpdate: () => { el.textContent = Math.round(o.v); },
      }),
    });
  });

  /* Closing CTA: the street's lamps light one by one */
  const lamps = gsap.utils.toArray('.lamps i');
  lamps.forEach((l) => l.classList.add('off'));
  ScrollTrigger.create({
    trigger: '.close', start: 'top 70%', once: true,
    onEnter: () => lamps.forEach((l, i) => gsap.delayedCall(0.14 * i, () => l.classList.remove('off'))),
  });

  /* Scroll-scrubbed glow behind the closing line */
  gsap.fromTo('.close .big', { scale: 0.92 }, {
    scale: 1, ease: 'none',
    scrollTrigger: { trigger: '.close', start: 'top bottom', end: 'center center', scrub: true },
  });
})();
