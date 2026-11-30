// Bolo catalog-agent benchmark against the live deployment's /api/llm.
const fs = require('fs');
const src = fs.readFileSync('bolo/app.js', 'utf8');
const SYS = eval(src.match(/const SYS_CATALOG = (`[\s\S]*?`);/)[1]);
const PRE = {}; for (const k of ['namkeen', 'kirana', 'chanderi']) PRE[k] = src.match(new RegExp(k + ": \\{ lang: '[^']+', phone: '\\d+', text: '([^']+)'"))[1];
const cases = [
  { id: 'Namkeen shop (Hindi)', text: PRE.namkeen, gt: [['sev', 240], ['poha', 60], ['mix', 220], ['bhujia', 200], ['garadu', 50], ['kaju', 900], ['gulab', 20], ['jalebi', 160], ['mawa', null]] },
  { id: 'Kirana (Hinglish)', text: PRE.kirana, gt: [['atta', 285], ['fortune', 155], ['namak', 28], ['doodh', 33], ['parle', 10], ['maggi', 14], ['cheeni|chini|sugar', 46], ['dal', 160], ['chawal|rice', 120], ['surf', 135], ['colgate', 58]] },
  { id: 'Chanderi weaver (Hindi)', text: PRE.chanderi, gt: [['cotton|buti|booti', 3200], ['zari|pure silk', 6500], ['dupatta', 1200], ['suit', 2400]] },
  { id: 'Sabzi cart (messy speech)', text: 'haan toh bhaiya mera thela hai rajwada ke paas, tamatar 40 rupay kilo, pyaaz 35, aloo 30 kilo, dhaniya 10 rupay ki gaddi, mirchi 80 kilo, nimbu 5 rupay ka ek, aur haan bhindi bhi hai uska rate kal batata hoon', gt: [['tamatar|tomato', 40], ['pyaaz|onion', 35], ['aloo|potato', 30], ['dhaniya|coriander', 10], ['mirchi|chilli|chili', 80], ['nimbu|lemon', 5], ['bhindi|okra|lady', null]] },
  { id: 'Marathi dairy', text: 'माझं दुकान आहे साई डेअरी, पुणे. गायीचं दूध 60 रुपये लिटर, म्हशीचं दूध 72 रुपये लिटर, दही 80 रुपये किलो, पनीर 420 रुपये किलो, तूप 750 रुपये किलो. सकाळी 6 ते रात्री 9.', gt: [['cow|गाय', 60], ['buffalo|म्हश', 72], ['curd|dahi|दही', 80], ['paneer|पनीर', 420], ['ghee|तूप', 750]] },
  { id: 'Bangle artisan (Hinglish)', text: 'Main Firozabad se hoon, kaanch ki chudiyan banata hoon. Plain kaanch ki chudi set 12 piece 150 rupay, bridal lac chuda 1800, kundan wali chudi set 650, bacchon ki chudiyan 80 rupay set. Wholesale pe 20 percent kam.', gt: [['plain', 150], ['bridal|lac|chuda', 1800], ['kundan', 650], ['bacch|kid|child', 80]] },
];
(async () => {
  const out = [JSON.parse(fs.readFileSync('bbench.log','utf8').split('\n')[0])];
  for (const c of cases.slice(1)) {
    const t0 = Date.now(); let d = null, model = '';
    for (let a = 0; a < 3 && !d; a++) {
      try { const r = await fetch('https://text.pollinations.ai/openai', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'openai', response_format: { type: 'json_object' }, messages: [{ role: 'system', content: SYS }, { role: 'user', content: `Shop owner said:\n"""${c.text}"""` }] }) });
        const j = await r.json(); if (!r.ok) throw new Error(JSON.stringify(j).slice(0,100)); model = 'gpt (pollinations, keyless)';
        const m = j.choices[0].message.content.match(/\{[\s\S]*\}/); d = JSON.parse(m[0]); } catch (e) { console.log('retry', c.id, String(e).slice(0, 120)); await new Promise((r) => setTimeout(r, 47000)); }
    }
    const ms = Date.now() - t0; const items = d?.items || [];
    let found = 0, priceOk = 0, invented = 0;
    for (const [kw, price] of c.gt) {
      const re = new RegExp(kw, 'i'); const it = items.find((i) => re.test(`${i.name} ${i.name_hi} ${i.desc || ''}`));
      if (it) { found++; if ((price === null && it.price == null) || Number(it.price) === price) priceOk++; else if (price === null && it.price != null) invented++; }
    }
    const row = { id: c.id, gt: c.gt.length, found, priceOk, invented, extra: Math.max(0, items.length - c.gt.length), shop: d?.shop?.name, ms, model };
    console.log(JSON.stringify(row)); out.push(row);
    await new Promise((r) => setTimeout(r, 46000));
  }
  fs.writeFileSync('bbench.json', JSON.stringify(out, null, 1));
})();
