// Build step: fetches Bolo's prototype product-photo library (AI-generated, free tier: 1 image / 45 s per IP).
// Writes public/img/<slug>.jpg. Missing images fall back to emoji tiles in the app, so a failed fetch never breaks the build.
const fs = require('fs'), path = require('path');
const OUT = process.argv[2] || 'public/img';
const LIST = fs.readFileSync(path.join(__dirname, 'images.txt'), 'utf8').trim().split('\n').map((l) => l.split('|'));
const PREV = process.env.PREV_ORIGIN || 'https://bolo-dukaan.vercel.app';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const deadline = Date.now() + (Number(process.env.IMG_BUDGET_MIN || 30) * 60000);
  for (const [slug, prompt] of LIST) {
    const f = path.join(OUT, slug + '.jpg');
    if (fs.existsSync(f)) continue;
    // reuse the photo if the current production deployment already has it
    try { const r = await fetch(`${PREV}/img/${slug}.jpg`, { signal: AbortSignal.timeout(15000) }); const buf = Buffer.from(await r.arrayBuffer()); if (r.ok && buf.length > 5000 && /image/.test(r.headers.get('content-type') || '')) { fs.writeFileSync(f, buf); console.log('reused', slug); continue; } } catch {}
    for (let t = 0; t < 4 && Date.now() < deadline; t++) {
      const u = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt + ', product photography, soft natural light, plain warm background, no text')}?width=384&height=384&nologo=true&seed=11`;
      try {
        const r = await fetch(u, { signal: AbortSignal.timeout(90000) });
        const buf = Buffer.from(await r.arrayBuffer());
        if (r.ok && buf.length > 5000 && buf.includes('originalPrompt')) { fs.writeFileSync(f, buf); console.log('ok', slug, buf.length); await sleep(46000); break; }
        console.log('retry', slug, r.status, buf.length);
      } catch (e) { console.log('err', slug, e.message); }
      await sleep(47000);
    }
  }
  console.log('images:', fs.readdirSync(OUT).length);
})();
