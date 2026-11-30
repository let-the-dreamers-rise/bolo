// Static build for Vercel: copy the app into public/, then (optionally) fetch the product-photo library.
const fs = require('fs'); const { execFileSync } = require('child_process');
fs.mkdirSync('public/img', { recursive: true });
for (const f of ['index.html', 'app.js', 'styles.css', 'demo.js']) fs.copyFileSync(f, 'public/' + f);
if (fs.existsSync('img')) for (const f of fs.readdirSync('img')) fs.copyFileSync('img/' + f, 'public/img/' + f);
if (process.env.FETCH_IMAGES !== '0') execFileSync('node', ['fetch-images.js', 'public/img'], { stdio: 'inherit', env: { ...process.env, IMG_BUDGET_MIN: '20' } });
