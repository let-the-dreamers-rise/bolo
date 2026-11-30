/* Toy: a tiny on-device parser turns a spoken-style line into lit shelf tags. */
(() => {
  const form = document.getElementById('sayForm');
  const input = document.getElementById('sayIn');
  const shelf = document.getElementById('shelf');
  const deva = '०१२३४५६७८९';
  const digits = (s) => s.replace(/[०-९]/g, (d) => deva.indexOf(d));

  const parse = (line) => digits(line)
    .split(/,|،|\n|;|\s+और\s+|\s+aur\s+|\s+and\s+/i)
    .map((s) => s.trim()).filter(Boolean).slice(0, 12)
    .map((chunk) => {
      const m = chunk.match(/^(.*?)[\s:-]*(?:₹|rs\.?\s*)?(\d+(?:\.\d+)?)\s*(?:₹|rs\.?|rupees?|रुपये|रुपया)?(?:\s*(?:\/|per|का|की)?\s*(kg|किलो|pc|piece|पीस|packet|पैकेट|litre|लीटर))?\s*$/i);
      if (m && m[1].trim()) return { name: m[1].trim(), price: +m[2], unit: m[3] || '' };
      return { name: chunk.replace(/[₹\d]/g, '').trim() || chunk, price: null, unit: '' };
    });

  const render = (animate) => {
    const items = parse(input.value);
    shelf.replaceChildren();
    if (!items.length) {
      const li = document.createElement('li');
      li.className = 'empty';
      li.textContent = 'Say a few items with prices, like “chai 10, samosa 15”.';
      shelf.append(li);
      return;
    }
    items.forEach((it) => {
      const li = document.createElement('li');
      const b = document.createElement('b');
      const em = document.createElement('em');
      b.textContent = it.name;
      if (it.price == null) { li.classList.add('ask'); em.textContent = 'Price?'; }
      else em.textContent = '₹' + it.price + (it.unit ? ' / ' + it.unit : '');
      li.append(b, em);
      shelf.append(li);
    });
    if (animate && window.BOLO && window.BOLO.anim()) {
      gsap.fromTo(shelf.children,
        { opacity: 0, y: 26, scale: 0.8, boxShadow: '0 0 0 rgba(255,179,71,0)' },
        { opacity: 1, y: 0, scale: 1, boxShadow: '0 0 26px rgba(255,179,71,.45)', duration: 0.8, ease: 'expo.out', stagger: 0.08, clearProps: 'transform' });
    }
  };

  form.addEventListener('submit', (e) => { e.preventDefault(); render(true); });
  document.querySelectorAll('.chip').forEach((c) => c.addEventListener('click', () => {
    input.value = c.dataset.say;
    render(true);
  }));

  render(false);
  if (window.BOLO && window.BOLO.anim()) {
    ScrollTrigger.create({ trigger: shelf, start: 'top 85%', once: true, onEnter: () => render(true) });
  }
})();
