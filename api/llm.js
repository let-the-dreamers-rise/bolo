// Bolo LLM proxy: used only when the browser's direct call to the keyless model is rate-limited.
// Provider chain (free tiers): Gemini (if GEMINI_API_KEY) -> keyless GPT (Pollinations).
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(200).json({ ok: true, gemini: !!process.env.GEMINI_API_KEY });
  let body = req.body; if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  const messages = Array.isArray(body?.messages) ? body.messages.slice(0, 4).map((m) => ({ role: m.role === 'system' ? 'system' : 'user', content: String(m.content || '').slice(0, 12000) })) : [];
  if (!messages.length) return res.status(400).json({ error: 'messages required' });
  const provs = [];
  if (process.env.GEMINI_API_KEY) provs.push({ name: 'gemini-2.5-flash', url: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', model: 'gemini-2.5-flash', key: process.env.GEMINI_API_KEY });
  provs.push({ name: 'gpt (pollinations)', url: 'https://text.pollinations.ai/openai', model: 'openai' });
  const errs = [];
  for (const p of provs) {
    try {
      const h = { 'Content-Type': 'application/json' }; if (p.key) h.Authorization = `Bearer ${p.key}`;
      const r = await fetch(p.url, { method: 'POST', headers: h, body: JSON.stringify({ model: p.model, messages, response_format: { type: 'json_object' } }) });
      const t = await r.text(); if (!r.ok) throw new Error(`${p.name} ${r.status}`);
      const j = JSON.parse(t); return res.status(200).json({ model: p.name, content: j.choices?.[0]?.message?.content || '' });
    } catch (e) { errs.push(String(e.message || e)); }
  }
  return res.status(502).json({ error: 'AI busy', details: errs });
};
