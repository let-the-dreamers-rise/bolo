# Bolo: speak your shop online

**BUILD 2036 · TiE Global Summit 2026 · Frontier 06, The Rise of New India**

A shop owner taps the mic and describes their shop in Hindi, Hinglish or any Indian language. Bolo turns that speech into a live store with bilingual names, prices and photos, a QR poster for the counter, WhatsApp ordering, and an ONDC (Beckn) catalog. Stock updates work by voice too: "kaju katli khatam, jalebi ab 180, naya item samosa 15 rupaye".

- Live: https://bolo-dukaan.vercel.app
- One-click demo: https://bolo-dukaan.vercel.app/?demo=namkeen&update=1 (also `?demo=kirana`, `?demo=chanderi`)

## How it works

1. **Speech to text** runs on the phone, using the Web Speech API in 9 Indian languages. Typing or pasting also works.
2. **Catalog agent** (`SYS_CATALOG` in `app.js`): an LLM turns the transcript into strict JSON. That covers the shop's name, type, area, hours, delivery and payment terms, and an ONDC domain. Each item gets an English name, a Devanagari name, a category, a price, a unit, an emoji and a short description. Prices are never invented: an item spoken without a price gets `null`, and Bolo asks a follow-up question.
3. **The store lives in its link.** The catalog is compressed with deflate-raw and encoded as base64url inside the URL fragment (`/#s=…`). There is no database and no login, and nothing is stored on a server.
4. **Customer side:** opening the link or scanning the QR shows a quick-commerce style store with a cart. The order opens in WhatsApp (`wa.me`), addressed to the shop's number, with every item listed and the total.
5. **Stock agent** (`SYS_UPDATE`): a spoken update becomes edit operations (`out_of_stock`, `in_stock`, `set_price`, `add`, `remove`) on the live catalog. The link, QR code and ONDC file refresh after each update.
6. **ONDC export:** a Beckn `on_search` catalog JSON for the shop, using ONDC retail domains RET10 to RET16.
7. **Photos:** spoken items are matched to a small library of product photos. The prototype has 25 common Indian products, AI-generated at build time by `fetch-images.js`. Any item without a match shows an emoji tile.

## AI providers (free tiers only)

- The browser calls a keyless GPT-class model (Pollinations) directly, so rate limits apply to each user rather than to our server.
- If that fails, the browser falls back to `/api/llm` on our server. It uses Gemini 2.5 Flash when `GEMINI_API_KEY` is set, and the keyless model otherwise.
- If no AI is reachable, a local parser still builds a basic catalog.

## Run locally

Requires Node 22.

```
node build.js          # copies the app into public/ and fetches the photo library (set FETCH_IMAGES=0 to skip)
npx serve public       # or any static server; /api/llm needs Vercel (vercel dev)
```

## Files

- `index.html`, `styles.css`, `app.js`: the whole app. Plain JavaScript with no framework.
- `demo.js`: one-click demo links.
- `api/llm.js`: the provider-failover proxy.
- `build.js`, `fetch-images.js`, `images.txt`: the static build step and the product photo library.

Built by Ashwin Goyal (solo).
