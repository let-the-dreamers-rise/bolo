// Bolo: speak your shop online. Voice -> AI catalog agent -> store-in-a-link + WhatsApp orders + ONDC export.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const inr = (n) => '₹' + Number(n).toLocaleString('en-IN');

const PRESETS = {
  namkeen: { lang: 'hi-IN', phone: '9876543210', text: 'मेरी दुकान का नाम शर्मा नमकीन भंडार है, सराफा बाज़ार, इंदौर में। रतलामी सेव 240 रुपये किलो, इंदौरी पोहा 60 रुपये किलो, खट्टा मीठा मिक्सचर 220 रुपये किलो, भुजिया 200 रुपये किलो, गराडू मसाला 50 रुपये का पैकेट, काजू कतली 900 रुपये किलो, गुलाब जामुन 20 रुपये पीस, जलेबी 160 रुपये किलो, और मावा बाटी भी मिलती है। सुबह 8 से रात 11 बजे तक खुला है। 3 किलोमीटर तक होम डिलीवरी फ्री, पेमेंट UPI से।' },
  kirana: { lang: 'en-IN', phone: '9123456780', text: 'Gupta General Store, Vijay Nagar Indore. Aashirvaad atta 5 kilo 285 rupay, Fortune soyabean tel 1 litre 155, Tata namak 28, Amul doodh aadha litre 33, Parle-G 10 wala, Maggi 14 rupay, cheeni 46 kilo, toor dal 160 kilo, basmati chawal 120 kilo, Surf Excel 1 kilo 135, Colgate 100 gram 58. Subah 7 se raat 10 baje tak. 500 ke upar free delivery, UPI aur cash dono chalega.' },
  chanderi: { lang: 'hi-IN', phone: '9988776655', text: 'मैं रुख़साना, चंदेरी से हूँ, हाथ से हैंडलूम साड़ी बुनती हूँ। चंदेरी सिल्क कॉटन साड़ी बूटी वर्क 3200 रुपये, प्योर सिल्क ज़री बॉर्डर साड़ी 6500, चंदेरी दुपट्टा 1200, सूट पीस 2400, और कस्टम रंग में भी बना देती हूँ। ऑर्डर के 7 दिन में बना के पूरे भारत में शिपिंग करती हूँ।' },
};
const UPDATE_PRESET = 'काजू कतली खत्म हो गई, जलेबी अब 180 रुपये किलो, और नया आइटम: समोसा 15 रुपये पीस';

const SYS_CATALOG = `You are Bolo's catalog agent. A small Indian shop owner or artisan has SPOKEN (speech-to-text, may be messy, any Indian language or Hinglish) a description of their shop. Build their online store catalog.
Rules: include EVERY product mentioned. Never invent prices: if no price was spoken use null. Keep units exactly as spoken (kg, 500 g, piece, packet, litre, ...). "name" is a clear English/Roman name customers search for (keep brand names), "name_hi" is the name in Devanagari Hindi. One fitting emoji per item. "cat" is a short English category. "desc" <= 8 words English, appetising and factual, no claims not spoken.
Shop: infer name, Devanagari name, type (e.g. "Namkeen & sweets", "Kirana", "Handloom"), area, city, hours, delivery terms, payment modes. Tagline: warm, <= 8 words English plus Hindi version. "ondc_domain": one of "ONDC:RET10" (grocery), "ONDC:RET11" (food & beverage), "ONDC:RET12" (fashion), "ONDC:RET13" (beauty), "ONDC:RET14" (electronics), "ONDC:RET16" (home & decor). "questions": up to 3 short follow-up questions for missing info (e.g. a missing price), in Hinglish.
Return ONLY compact JSON:
{"shop":{"name":string,"name_hi":string,"type":string,"area":string|null,"city":string|null,"hours":string|null,"delivery":string|null,"payment":string|null,"tagline":string,"tagline_hi":string,"emoji":string,"ondc_domain":string},"items":[{"name":string,"name_hi":string,"cat":string,"price":number|null,"unit":string,"emoji":string,"desc":string}],"questions":[string]}`;

const SYS_UPDATE = `You are Bolo's stock agent. The shop owner spoke a stock/price update (any Indian language, Hinglish). Given the current catalog (id, name, name_hi, price, unit, in_stock), output the edits.
"khatam / khatm / खत्म / nahi hai / out" = out_of_stock. "aa gaya / wapas / available" = in_stock. "X rupay sasta" = lower price by X; "mehenga" = raise; "ab X" = set price X. New products = add (with name, name_hi, cat, price, unit, emoji, desc <= 8 words; reuse one of the catalog's existing categories when it fits). Match items by meaning across scripts (e.g. "jalebi" = "जलेबी").
Return ONLY compact JSON: {"ops":[{"op":"out_of_stock"|"in_stock"|"set_price"|"remove","id":string,"price":number|null}|{"op":"add","item":{"name":string,"name_hi":string,"cat":string,"price":number|null,"unit":string,"emoji":string,"desc":string}}],"summary":string (English, <= 15 words)}`;

// ---------------- LLM: browser-direct keyless model -> our proxy (Gemini if keyed) ----------------
const engineLog = [];
function repairJSON(s) {
  const m = String(s).match(/\{[\s\S]*/); if (!m) throw new Error('no JSON');
  let t = m[0].trim();
  try { return JSON.parse(t); } catch {}
  const end = t.lastIndexOf('}'); if (end > 0) { try { return JSON.parse(t.slice(0, end + 1)); } catch {} }
  let inStr = false, e = false; const st = [];
  for (const ch of t) { if (inStr) { if (e) e = false; else if (ch === '\\') e = true; else if (ch === '"') inStr = false; continue; } if (ch === '"') inStr = true; else if (ch === '{' || ch === '[') st.push(ch); else if (ch === '}' || ch === ']') st.pop(); }
  if (inStr) t += '"'; t = t.replace(/,\s*$/, ''); while (st.length) t += st.pop() === '{' ? '}' : ']';
  return JSON.parse(t);
}
async function withTimeout(p, ms) { let to; const t = new Promise((_, rej) => (to = setTimeout(() => rej(new Error('timeout')), ms))); try { return await Promise.race([p, t]); } finally { clearTimeout(to); } }
async function llm(messages) {
  const t0 = performance.now();
  try {
    const r = await withTimeout(fetch('https://text.pollinations.ai/openai', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'openai', messages, response_format: { type: 'json_object' } }) }), 50000);
    if (!r.ok) throw new Error('direct ' + r.status);
    const j = await r.json();
    const data = repairJSON(j.choices?.[0]?.message?.content || '');
    engineLog.push(`GPT (keyless, from your browser) ${Math.round(performance.now() - t0)} ms`);
    return data;
  } catch (e1) {
    const r = await withTimeout(fetch('/api/llm', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages }) }), 58000);
    const j = await r.json();
    if (!r.ok) throw new Error(j.error || 'AI busy');
    engineLog.push(`${j.model} via Bolo server ${Math.round(performance.now() - t0)} ms`);
    return repairJSON(j.content);
  }
}

// ---------------- local fallback parser (works with no AI at all) ----------------
const UNIT_RE = /(kilo|kg|किलो|ग्राम|gram|g\b|litre|liter|लीटर|piece|पीस|packet|पैकेट|dozen|दर्जन|meter|मीटर)/i;
function localCatalog(text) {
  const parts = text.split(/[,।\n.;]| aur | और /).map((s) => s.trim()).filter(Boolean);
  const items = [];
  for (const p of parts) {
    const m = p.match(/^(.*?)(\d[\d,]*)\s*(रुपये|रुपए|rupay|rupees|rs|₹)?\s*(.*)$/i);
    if (!m) continue;
    let name = m[1].replace(/(का|की|के|ka|ki|ke|wala|वाला)\s*$/i, '').replace(/\d.*$/, '').trim();
    if (!name || name.length > 40 || /सुबह|subah|delivery|डिलीवरी|बजे|baje|किलोमीटर/i.test(p)) continue;
    const um = p.match(UNIT_RE);
    items.push({ name, name_hi: name, cat: 'Products', price: Number(m[2].replace(/,/g, '')), unit: um ? um[1] : 'piece', emoji: '🛍️', desc: '' });
  }
  const nm = text.match(/(?:नाम|naam)\s*(?:है)?\s*([^,।]+?)(?:\s+है)?[,।]/) || text.match(/^([^,.।]+)/);
  return { shop: { name: (nm ? nm[1] : 'My Shop').trim().slice(0, 40), name_hi: '', type: 'Local shop', area: null, city: null, hours: null, delivery: null, payment: 'UPI', tagline: 'Order on WhatsApp in one tap', tagline_hi: 'व्हाट्सऐप पर ऑर्डर करें', emoji: '🛍️', ondc_domain: 'ONDC:RET10' }, items, questions: [] };
}

// ---------------- state + link encoding ----------------
let store = null; // {shop, items:[{id,...,oos,isNew}], phone}
let uid = 0;
const nid = () => 'i' + (++uid).toString(36);
async function encodeStore(st) {
  const compact = { s: st.shop, p: st.phone || '', i: st.items.map((x) => [x.name, x.name_hi, x.cat, x.price, x.unit, x.emoji, 0, x.oos ? 1 : 0]) };
  const bytes = new TextEncoder().encode(JSON.stringify(compact));
  if (window.CompressionStream) {
    const cs = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'));
    const buf = new Uint8Array(await new Response(cs).arrayBuffer());
    return 'z' + b64u(buf);
  }
  return 'j' + b64u(bytes);
}
async function decodeStore(code) {
  let bytes = unb64u(code.slice(1));
  if (code[0] === 'z') { const ds = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')); bytes = new Uint8Array(await new Response(ds).arrayBuffer()); }
  const c = JSON.parse(new TextDecoder().decode(bytes));
  return { shop: c.s, phone: c.p, items: c.i.map((a) => ({ id: nid(), name: a[0], name_hi: a[1], cat: a[2], price: a[3], unit: a[4], emoji: a[5], desc: a[6] || "", oos: !!a[7] })) };
}
function b64u(u8) { let s = ''; u8.forEach((b) => (s += String.fromCharCode(b))); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function unb64u(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); const b = atob(s); return Uint8Array.from(b, (c) => c.charCodeAt(0)); }
let link = '';

// ---------------- product photo library ----------------
// Spoken items are matched to Bolo's photo library of common Indian products (prototype: 25 SKUs).
// No match -> a clean emoji tile. Roadmap: owner snaps their own photo, brand packshots via ONDC catalog libraries.
const LIB = [
  ['sev', /ratlami|ratlam|\bsev\b|सेव/i], ['poha', /poha|पोहा/i], ['mixture', /mixture|मिक्सचर|chiwda|चिवड़ा/i], ['bhujia', /bhujia|भुजिया/i],
  ['garadu', /garadu|गराडू/i], ['kajukatli', /kaju|काजू/i], ['gulabjamun', /gulab|गुलाब जामुन/i], ['jalebi', /jalebi|जलेबी/i],
  ['mawabati', /mawa|मावा/i], ['samosa', /samosa|समोसा/i], ['atta', /atta|आटा|flour/i], ['oil', /\boil\b|\btel\b|तेल/i],
  ['salt', /namak|नमक|salt/i], ['milk', /doodh|दूध|milk/i], ['biscuit', /parle|biscuit|बिस्किट/i], ['noodles', /maggi|noodle|मैगी/i],
  ['sugar', /cheeni|chini|चीनी|sugar/i], ['dal', /\bdal\b|daal|दाल/i], ['rice', /chawal|चावल|rice|basmati/i], ['detergent', /surf|detergent|washing/i],
  ['toothpaste', /colgate|toothpaste|मंजन/i], ['silksaree', /(pure silk|zari).*saree|saree.*(zari|pure silk)|ज़री/i], ['saree', /saree|sari|साड़ी/i],
  ['dupatta', /dupatta|दुपट्टा/i], ['suit', /suit|सूट/i],
];
function imgUrl(it) {
  const hay = `${it.name} ${it.name_hi || ''}`;
  for (const [slug, re] of LIB) if (re.test(hay)) return `/img/${slug}.jpg`;
  return null;
}
function seedOf(s) { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 100000; }

// ---------------- storefront renderer (used in phone preview and on the public link) ----------------
function renderStore(root, st, opts = {}) {
  const cart = root._cart || (root._cart = {});
  const filt = root._cat || 'All';
  st.items.forEach((i) => { if (i.cat) i.cat = i.cat.charAt(0).toUpperCase() + i.cat.slice(1); });
  const cats = ['All', ...new Set(st.items.map((i) => i.cat).filter(Boolean))];
  const s = st.shop;
  const metas = [s.area && s.city ? `📍 ${s.area}, ${s.city}` : s.city || s.area ? `📍 ${s.city || s.area}` : '', s.hours ? `🕘 ${s.hours}` : '', s.delivery ? `🛵 ${s.delivery}` : '', s.payment ? `💳 ${s.payment}` : ''].filter(Boolean);
  const items = st.items.filter((i) => filt === 'All' || i.cat === filt);
  const count = Object.values(cart).reduce((a, b) => a + b, 0);
  const total = Object.entries(cart).reduce((a, [id, q]) => { const it = st.items.find((x) => x.id === id); return a + (it && it.price ? it.price * q : 0); }, 0);
  root.innerHTML = `
    <div class="sf-head"><span class="sf-badge">${esc(s.emoji || '🛍️')} ${esc(s.type || 'Shop')}</span>
      <h2>${esc(s.name)}</h2>${s.name_hi ? `<div class="hi">${esc(s.name_hi)}</div>` : ''}
      <div class="sf-tag">${esc(s.tagline || '')}${s.tagline_hi ? ` · <span class="hi">${esc(s.tagline_hi)}</span>` : ''}</div>
      <div class="meta">${metas.map((m) => `<span>${esc(m)}</span>`).join('')}</div></div>
    <div class="sf-cats">${cats.map((c) => `<button class="${c === filt ? 'on' : ''}" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}</div>
    <div class="sf-list">${items.map((it) => {
      const u = imgUrl(it); const q = cart[it.id] || 0;
      return `<div class="it ${it.oos ? 'oos' : ''} ${it._flash ? 'flash' : ''}" data-id="${it.id}">
        ${it.oos ? '<span class="oosb">OUT OF STOCK</span>' : it.isNew ? '<span class="newb">NEW</span>' : ''}
        <div class="ph">${esc(it.emoji || '🛍️')}${u ? `<img alt="" src="${u}" onload="this.classList.add('ok')" onerror="this.style.display='none'">` : ''}</div>
        <div class="bd"><div class="nm">${esc(it.name)}</div>${it.name_hi && it.name_hi !== it.name ? `<div class="nh">${esc(it.name_hi)}</div>` : ''}
        <div class="pr">${it.price != null ? `${inr(it.price)} <small>/ ${esc(it.unit || 'piece')}</small>` : '<span class="ask">Price on request</span>'}</div>
        ${it.oos ? '' : q ? `<div class="qty"><button data-dec="${it.id}">−</button>${q}<button data-inc="${it.id}">+</button></div>` : `<button class="add" data-inc="${it.id}">ADD</button>`}</div></div>`;
    }).join('')}</div>
    <div class="sf-foot">Made with <b>Bolo</b> · spoken into existence in under a minute</div>
    ${root._sheet ? sheetHTML(st, cart, total) : count ? `<div class="cartbar" data-open="1"><div>${count} item${count > 1 ? 's' : ''} · ${inr(total)}<small>Order on WhatsApp, pay by UPI on delivery</small></div><div>View cart →</div></div>` : ''}`;
  st.items.forEach((i) => delete i._flash);
  root.onclick = (e) => {
    const b = e.target.closest('button,[data-open],a'); if (!b) return;
    if (b.dataset.cat) { root._cat = b.dataset.cat; renderStore(root, st, opts); }
    else if (b.dataset.inc) { cart[b.dataset.inc] = (cart[b.dataset.inc] || 0) + 1; renderStore(root, st, opts); }
    else if (b.dataset.dec) { cart[b.dataset.dec]--; if (cart[b.dataset.dec] <= 0) delete cart[b.dataset.dec]; renderStore(root, st, opts); }
    else if (b.dataset.open) { root._sheet = true; renderStore(root, st, opts); root.scrollTop = root.scrollHeight; }
    else if (b.dataset.close) { root._sheet = false; renderStore(root, st, opts); }
  };
  root.oninput = (e) => { if (e.target.dataset.f) { root['_' + e.target.dataset.f] = e.target.value; const a = $('.wa', root); if (a) a.href = waOrder(st, cart, root); } };
}
function orderText(st, cart, root) {
  const lines = []; let total = 0, n = 0;
  for (const [id, q] of Object.entries(cart)) { const it = st.items.find((x) => x.id === id); if (!it) continue; n++; const sub = it.price ? it.price * q : 0; total += sub; lines.push(`${n}. ${it.name}${it.name_hi && it.name_hi !== it.name ? ` (${it.name_hi})` : ''} × ${q}${it.unit ? ` (${it.unit})` : ''} = ${it.price ? inr(sub) : 'price?'}`); }
  return `🛒 *New order via Bolo*\n${st.shop.name}\n\n${lines.join('\n')}\n\n*Total: ${inr(total)}*\nName: ${root?._name || ''}\nAddress: ${root?._addr || ''}\nPayment: UPI / cash on delivery`;
}
function waOrder(st, cart, root) { const ph = (st.phone || '').replace(/\D/g, ''); return `https://wa.me/${ph ? (ph.length === 10 ? '91' + ph : ph) : ''}?text=${encodeURIComponent(orderText(st, cart, root))}`; }
function sheetHTML(st, cart, total) {
  const rows = Object.entries(cart).map(([id, q]) => { const it = st.items.find((x) => x.id === id); return it ? `<tr><td>${esc(it.name)} × ${q}</td><td>${it.price ? inr(it.price * q) : '—'}</td></tr>` : ''; }).join('');
  return `<div class="sheet"><button class="x" data-close="1">✕</button><h3>Your order</h3><table>${rows}<tr><td><b>Total</b></td><td><b>${inr(total)}</b></td></tr></table>
    <input data-f="name" placeholder="Your name"><input data-f="addr" placeholder="Delivery address / landmark">
    <a class="wa" target="_blank" rel="noopener" href="${esc(waOrder(st, cart, null))}">Send order on WhatsApp</a></div>`;
}

// ---------------- studio ----------------
const STAGES = ['Listening', 'Understanding speech', 'Building catalog', 'Photos', 'Store link + QR'];
function stages(i) { $('#stages').innerHTML = STAGES.map((s, k) => `<span class="stg ${k < i ? 'done' : k === i ? 'run' : ''}">${k < i ? '✓ ' : ''}${s}</span>`).join(''); }

async function build() {
  const text = $('#txt').value.trim();
  if (!text) { $('#txt').focus(); $('#micHint').innerHTML = '<b>Speak or type your shop details first.</b>'; return; }
  $('#build').disabled = true; $('#build').textContent = 'Building…'; stages(1);
  const t0 = performance.now();
  let data, ai = true;
  try {
    setTimeout(() => stages(2), 700);
    data = await llm([{ role: 'system', content: SYS_CATALOG }, { role: 'user', content: `Shop owner said (language hint ${$('#lang').value}):\n"""${text.slice(0, 6000)}"""` }]);
    if (!data?.items?.length) throw new Error('empty');
  } catch (e) { data = localCatalog(text); ai = false; engineLog.push('AI busy: used on-device parser'); }
  store = { shop: data.shop || {}, phone: $('#phone').value.trim(), items: (data.items || []).map((x) => ({ id: nid(), ...x, price: x.price == null || x.price === '' ? null : Number(x.price) })), questions: data.questions || [] };
  stages(3);
  await refresh();
  stages(5);
  const secs = ((performance.now() - t0) / 1000).toFixed(1);
  $('#engine').textContent = `Built in ${secs}s · ${engineLog.slice(-1)[0] || ''}${ai ? '' : ' (connect a Gemini key for full AI quality)'}`;
  $('#build').disabled = false; $('#build').textContent = 'Rebuild store →';
  $('#updateBox').classList.remove('hidden'); $('#share').classList.remove('hidden');
}

async function refresh() {
  const pv = $('#preview'); renderStore(pv, store);
  const code = await encodeStore(store);
  link = `${location.origin}/#s=${code}`;
  $('#openStore').href = link;
  $('#waShare').href = `https://wa.me/?text=${encodeURIComponent(`${store.shop.name} is now online! Order here: ${link}`)}`;
  drawQR($('#qr'), link);
  const priced = store.items.filter((i) => i.price != null).length, oos = store.items.filter((i) => i.oos).length;
  $('#health').innerHTML = `<b>Catalog health</b> · ${store.items.length} products · ${priced} priced${priced < store.items.length ? ` · <span class="warn">${store.items.length - priced} need a price</span>` : ''}${oos ? ` · ${oos} out of stock` : ''} · ONDC domain <b>${esc(store.shop.ondc_domain || 'ONDC:RET10')}</b>
    ${store.questions?.length ? `<div class="warn" style="margin-top:6px">Bolo asks: ${store.questions.map(esc).join(' · ')}</div>` : ''}`;
}
function drawQR(el, text) {
  try { const q = qrcode(0, 'L'); q.addData(text); q.make(); el.innerHTML = q.createSvgTag({ cellSize: 3, margin: 2, scalable: true }); }
  catch (e) { el.innerHTML = '<small class="muted">Link too long for QR</small>'; }
}

// stock updates by voice
async function applyUpdate() {
  const cmd = $('#upd').value.trim(); if (!cmd || !store) return;
  $('#apply').disabled = true; $('#apply').textContent = 'Updating…';
  let res;
  try {
    const cat = store.items.map((i) => ({ id: i.id, name: i.name, name_hi: i.name_hi, cat: i.cat, price: i.price, unit: i.unit, in_stock: !i.oos }));
    res = await llm([{ role: 'system', content: SYS_UPDATE }, { role: 'user', content: `Catalog: ${JSON.stringify(cat)}\n\nOwner said: """${cmd}"""` }]);
  } catch { res = localUpdate(cmd); }
  const log = [];
  for (const op of res.ops || []) {
    const it = store.items.find((x) => x.id === op.id);
    if (op.op === 'add' && op.item?.name) { const n = { id: nid(), ...op.item, price: op.item.price == null ? null : Number(op.item.price), isNew: true, _flash: true }; store.items.unshift(n); log.push(['new', `Added <b>${esc(n.name)}</b> ${n.price != null ? inr(n.price) + ' / ' + esc(n.unit || '') : ''}`]); }
    else if (!it) continue;
    else if (op.op === 'out_of_stock') { it.oos = true; it._flash = true; log.push(['out', `<b>${esc(it.name)}</b> marked out of stock`]); }
    else if (op.op === 'in_stock') { it.oos = false; it._flash = true; log.push(['', `<b>${esc(it.name)}</b> back in stock`]); }
    else if (op.op === 'set_price' && op.price != null) { log.push(['', `<b>${esc(it.name)}</b> ${it.price != null ? inr(it.price) : '—'} → ${inr(op.price)}`]); it.price = Number(op.price); it._flash = true; }
    else if (op.op === 'remove') { store.items = store.items.filter((x) => x !== it); log.push(['out', `Removed <b>${esc(it.name)}</b>`]); }
  }
  $('#changes').innerHTML = (log.length ? log : [['', 'No matching products found. Try naming the item.']]).map(([c, t]) => `<li class="${c}">${t}</li>`).join('');
  await refresh();
  $('#apply').disabled = false; $('#apply').textContent = 'Update';
  $('#engine').textContent = `Update applied · ${engineLog.slice(-1)[0] || 'on-device'} · store link and QR refreshed`;
}
function localUpdate(cmd) {
  const ops = []; const c = cmd.toLowerCase();
  for (const it of store.items) {
    const names = [it.name, it.name_hi].filter(Boolean).map((n) => n.toLowerCase());
    const hit = names.find((n) => c.includes(n) || n.split(/\s+/).some((w) => w.length > 3 && c.includes(w)));
    if (!hit) continue;
    const seg = c.slice(c.indexOf(hit.split(/\s+/).find((w) => c.includes(w)) || hit)).split(/[,।]/)[0];
    if (/khatam|khatm|खत्म|ख़त्म|nahi|नहीं|out/.test(seg)) ops.push({ op: 'out_of_stock', id: it.id });
    const n = seg.match(/(\d+)/); if (n) ops.push({ op: 'set_price', id: it.id, price: Number(n[1]) });
  }
  return { ops };
}

function downloadONDC() {
  if (!store) return;
  const s = store.shop;
  const cat = {
    context: { domain: s.ondc_domain || 'ONDC:RET10', action: 'on_search', country: 'IND', city: 'std:0731', core_version: '1.2.0', bpp_id: 'bolo.app', timestamp: new Date().toISOString() },
    message: { catalog: { 'bpp/descriptor': { name: 'Bolo', short_desc: 'Voice-first seller app' }, 'bpp/providers': [{
      id: 'P-' + seedOf(s.name), descriptor: { name: s.name, short_desc: s.tagline, long_desc: [s.type, s.area, s.city].filter(Boolean).join(', ') },
      time: { label: 'enable', timestamp: new Date().toISOString(), schedule: { hours: s.hours || '' } },
      fulfillments: [{ id: 'F1', type: 'Delivery', contact: { phone: store.phone || '' } }],
      categories: [...new Set(store.items.map((i) => i.cat))].map((c) => ({ id: c, descriptor: { name: c } })),
      items: store.items.map((i, k) => ({ id: `I${k + 1}`, descriptor: { name: i.name, short_desc: i.desc || '', long_desc: i.name_hi || '', images: imgUrl(i) ? [location.origin + imgUrl(i)] : [] }, price: { currency: 'INR', value: i.price != null ? String(i.price) : '', maximum_value: i.price != null ? String(i.price) : '' }, quantity: { unitized: { measure: { unit: i.unit || 'unit', value: '1' } }, available: { count: i.oos ? '0' : '99' } }, category_id: i.cat, fulfillment_id: 'F1', '@ondc/org/available_on_cod': true, '@ondc/org/returnable': false })),
    }] } },
  };
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(cat, null, 2)], { type: 'application/json' })); a.download = `${s.name.replace(/\W+/g, '-').toLowerCase()}-ondc-catalog.json`; a.click();
}

function printPoster() {
  if (!store) return;
  const q = qrcode(0, 'L'); q.addData(link); q.make();
  $('#printable').innerHTML = `<div class="poster"><div style="font-size:60px">${esc(store.shop.emoji || '🛍️')}</div><h1>${esc(store.shop.name)}</h1><div class="hi">${esc(store.shop.name_hi || '')}</div>
    <div class="qrbig">${q.createSvgTag({ cellSize: 6, margin: 2, scalable: true })}</div><div class="scan">Scan karein · Order on WhatsApp</div><div class="hi">स्कैन करें और व्हाट्सऐप पर ऑर्डर करें</div><p style="margin-top:24px;color:#777">Made with Bolo</p></div>`;
  window.print();
}

// ---------------- speech ----------------
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
function listen(btn, target, append) {
  if (!SR) { target.focus(); $('#micHint').innerHTML = '<b>Voice needs Chrome on Android/desktop.</b><br><small>You can type or paste instead.</small>'; return; }
  if (btn._rec) { btn._rec.stop(); return; }
  const rec = new SR(); rec.lang = $('#lang').value; rec.continuous = true; rec.interimResults = true;
  const base = append ? target.value.trim() : '';
  let finalT = '';
  rec.onresult = (e) => { let interim = ''; for (let i = e.resultIndex; i < e.results.length; i++) { const r = e.results[i]; if (r.isFinal) finalT += r[0].transcript + ' '; else interim += r[0].transcript; } target.value = (base ? base + ' ' : '') + finalT + interim; };
  rec.onend = () => { btn.classList.remove('live'); btn._rec = null; if (btn.id === 'mic') { stages(1); $('#micHint').innerHTML = 'Got it. Tap <b>Build my store</b>, or the mic to add more.'; } };
  rec.onerror = (e) => { $('#micHint').innerHTML = `<b>Mic: ${esc(e.error)}</b><br><small>Allow microphone access, or type instead.</small>`; };
  btn._rec = rec; btn.classList.add('live'); if (btn.id === 'mic') { stages(0); $('#micHint').innerHTML = '<b>Listening…</b> speak naturally, tap again to stop.'; }
  rec.start();
}

// ---------------- boot ----------------
async function boot() {
  const m = location.hash.match(/^#s=(.+)$/);
  if (m) {
    try { const st = await decodeStore(m[1]); $('#studio').classList.add('hidden'); $('#storePage').classList.remove('hidden'); document.title = `${st.shop.name} · order online`; renderStore($('#storeFull'), st); return; }
    catch (e) { console.warn('bad store link', e); }
  }
  $$('[data-preset]').forEach((b) => (b.onclick = () => { const p = PRESETS[b.dataset.preset]; $('#txt').value = p.text; $('#lang').value = p.lang; $('#phone').value = p.phone; build(); }));
  $('#build').onclick = build;
  $('#mic').onclick = () => listen($('#mic'), $('#txt'), true);
  $('#mic2').onclick = () => listen($('#mic2'), $('#upd'), false);
  $('#apply').onclick = applyUpdate;
  $('#upd').onkeydown = (e) => { if (e.key === 'Enter') applyUpdate(); };
  $('#updPreset').onclick = () => { $('#upd').value = UPDATE_PRESET; applyUpdate(); };
  $('#copyLink').onclick = async () => { try { await navigator.clipboard.writeText(link); $('#copyLink').textContent = 'Copied ✓'; setTimeout(() => ($('#copyLink').textContent = 'Copy store link'), 1500); } catch {} };
  $('#ondc').onclick = downloadONDC;
  $('#poster').onclick = printPoster;
}
window.addEventListener('hashchange', () => location.reload());
boot();
