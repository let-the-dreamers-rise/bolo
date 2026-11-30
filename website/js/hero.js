/* Hero: spoken words fly onto the shelves, then the stall lights up. */
(() => {
  if (!window.BOLO || !window.BOLO.anim()) return;
  const stage = document.querySelector('.stage');
  const $ = (s) => stage.querySelector(s);
  const $$ = (s) => [...stage.querySelectorAll(s)];
  const words = $$('.word'), tags = $$('.tag'), pings = $$('.ping');
  const dark = $('.dark'), halo = $('.halo'), sign = $('.sign'), orb = $('.mic-orb');
  let tl;

  const centre = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };

  const build = () => {
    if (tl) tl.kill();
    tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
    tl.set(dark, { opacity: 1 })
      .set(halo, { opacity: 0 })
      .set(sign, { opacity: 0.2 })
      .set(tags, { opacity: 0, scale: 0.6, y: 12 })
      .set(words, { opacity: 0, x: 0, y: 14, scale: 1 })
      .set(pings, { opacity: 0, scale: 0.7, y: 12 })
      .set(orb, { opacity: 0, scale: 0.5 });

    // 1. the mic wakes
    tl.to(orb, { opacity: 1, scale: 1, duration: 0.6 }, 0.2);
    // 2. words are spoken, one after another
    tl.to(words, { opacity: 1, y: 0, duration: 0.5, stagger: 0.16 }, '>-0.1');
    // 3. each word flies to its shelf slot (measured live, so it fits any screen)
    tl.to(words, {
      x: (i, el) => centre(tags[i])[0] - centre(el)[0],
      y: (i, el) => centre(tags[i])[1] - centre(el)[1],
      scale: 0.55, opacity: 0, duration: 0.85, ease: 'power3.inOut', stagger: 0.11,
    }, '+=0.35');
    // 4. a tag ignites where each word lands
    tl.to(tags, { opacity: 1, scale: 1, y: 0, duration: 0.7, stagger: 0.11 }, '<+0.6');
    // 5. the sign flickers on, the dark lifts, the halo blooms
    tl.to(sign, { keyframes: { opacity: [0.2, 1, 0.35, 1, 0.6, 1] }, duration: 0.7, ease: 'none' }, '-=0.2');
    tl.to(dark, { opacity: 0, duration: 1.3, ease: 'power2.out' }, '<');
    tl.to(halo, { opacity: 1, duration: 1.6 }, '<');
    tl.to(orb, { opacity: 0, scale: 0.5, duration: 0.5 }, '<');
    // 6. the shop is open: QR ready, first order arrives
    tl.to(pings, { opacity: 1, scale: 1, y: 0, duration: 0.8, stagger: 0.55, ease: 'back.out(1.8)' }, '-=0.5');
    return tl;
  };

  // set the dark stall right away so nothing pops, then play when the stage is seen
  gsap.set(dark, { opacity: 1 }); gsap.set(halo, { opacity: 0 }); gsap.set(tags, { opacity: 0 }); gsap.set(pings, { opacity: 0 });
  const start = () => ScrollTrigger.create({ trigger: stage, start: 'top 80%', once: true, onEnter: build });
  (document.fonts ? Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1200))]) : Promise.resolve()).then(start);

  $('.replay').addEventListener('click', build);

  // the stall drifts up a little as you leave the hero
  gsap.to('.stall', {
    yPercent: -5, ease: 'none',
    scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true },
  });
})();
