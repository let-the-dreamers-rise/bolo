/* Pinned street: scroll walks you past five shops; each lamp catches as it passes. */
(() => {
  if (!window.BOLO || !window.BOLO.anim()) return;
  const sec = document.querySelector('.street');
  const lane = sec.querySelector('.lane');
  const shops = [...lane.children];
  const bar = sec.querySelector('.progress i');
  const dist = () => Math.max(0, lane.scrollWidth - document.documentElement.clientWidth);

  gsap.set(bar, { scaleX: 0 });
  const walk = gsap.to(lane, {
    x: () => -dist(), ease: 'none',
    scrollTrigger: {
      trigger: sec, start: 'top top', end: () => '+=' + dist(),
      pin: true, scrub: 0.6, invalidateOnRefresh: true, anticipatePin: 1,
      onUpdate: (self) => gsap.set(bar, { scaleX: self.progress }),
    },
  });

  shops.forEach((shop) => {
    ScrollTrigger.create({
      trigger: shop, containerAnimation: walk, start: 'left 72%',
      onEnter: () => shop.classList.add('lit'),
      onLeaveBack: () => shop.classList.remove('lit'),
    });
  });
})();
