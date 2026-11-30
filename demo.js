// One-click demo links for judges: /?demo=namkeen | kirana | chanderi  (add &update=1 to also run the voice stock update)
(() => {
  const q = new URLSearchParams(location.search); const d = q.get('demo');
  if (!d || location.hash.startsWith('#s=')) return;
  const b = document.querySelector(`[data-preset="${d}"]`); if (!b) return;
  setTimeout(() => { b.click(); b.scrollIntoView({ block: 'center' }); }, 400);
  if (q.get('update') === '1') {
    const t = setInterval(() => { const u = document.getElementById('updateBox'); if (u && !u.classList.contains('hidden')) { clearInterval(t); setTimeout(() => document.getElementById('updPreset').click(), 1500); } }, 500);
  }
})();
