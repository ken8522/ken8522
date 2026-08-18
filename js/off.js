/* Open Food Facts client.

   Two endpoints are used:
     search  — https://search.openfoodfacts.org/search   (search-a-licious)
     barcode — https://world.openfoodfacts.org/api/v2/product/<code>.json

   Open Food Facts is a free, crowd-sourced database. Coverage of packaged and
   branded products is excellent; whole foods are better served by the built-in
   table. Product records are community-entered, so completeness varies — any
   nutrient the record omits stays undefined rather than being counted as zero.

   OFF stores minerals and vitamins in GRAMS per 100 g, so they are converted
   here to the mg / µg that nutrition labels use. */

const OFF = (function () {
  'use strict';

  const SEARCH_URL = 'https://search.openfoodfacts.org/search';
  const PRODUCT_URL = 'https://world.openfoodfacts.org/api/v2/product/';
  const FIELDS = [
    'code', 'product_name', 'brands', 'quantity', 'serving_size', 'serving_quantity',
    'nutriments', 'nutriscore_grade', 'nova_group', 'categories_tags_en',
  ].join(',');
  const TIMEOUT_MS = 12000;

  const cache = new Map();       // barcode/query -> result
  let lastError = null;

  function num(v) {
    const n = typeof v === 'string' ? parseFloat(v) : v;
    return typeof n === 'number' && isFinite(n) ? n : undefined;
  }
  /** Multiply when present; keeps undefined as undefined so gaps stay honest. */
  function scaled(v, mult) {
    const n = num(v);
    return n === undefined ? undefined : n * mult;
  }

  function mapNutriments(nut) {
    if (!nut) return null;
    const kcal = num(nut['energy-kcal_100g']);
    const kj = num(nut['energy_100g']);
    const calories = kcal !== undefined ? kcal : (kj !== undefined ? kj / 4.184 : undefined);
    if (calories === undefined) return null;   // unusable without energy

    let sodium = scaled(nut['sodium_100g'], 1000);          // g -> mg
    if (sodium === undefined) {
      const salt = num(nut['salt_100g']);                   // salt -> sodium
      if (salt !== undefined) sodium = salt * 1000 / 2.5;
    }
    const n = {
      calories: calories,
      protein: num(nut['proteins_100g']) || 0,
      carbs: num(nut['carbohydrates_100g']) || 0,
      fat: num(nut['fat_100g']) || 0,
      fiber: num(nut['fiber_100g']),
      sugar: num(nut['sugars_100g']),
      addedSugar: num(nut['added-sugars_100g']),
      satFat: num(nut['saturated-fat_100g']),
      transFat: num(nut['trans-fat_100g']),
      cholesterol: scaled(nut['cholesterol_100g'], 1000),   // g -> mg
      sodium: sodium,
      potassium: scaled(nut['potassium_100g'], 1000),
      calcium: scaled(nut['calcium_100g'], 1000),
      iron: scaled(nut['iron_100g'], 1000),
      vitaminA: scaled(nut['vitamin-a_100g'], 1e6),         // g -> µg
      vitaminC: scaled(nut['vitamin-c_100g'], 1000),        // g -> mg
      vitaminD: scaled(nut['vitamin-d_100g'], 1e6),         // g -> µg
    };
    Object.keys(n).forEach(k => { if (n[k] === undefined) delete n[k]; });
    return n;
  }

  /** Convert an OFF product record into the app's Food shape (per 100 g). */
  function toFood(p) {
    if (!p) return null;
    const nutrients = mapNutriments(p.nutriments);
    if (!nutrients) return null;
    const name = (p.product_name || '').trim();
    if (!name) return null;

    const servings = [];
    const sq = num(p.serving_quantity);
    if (sq && sq > 0) {
      const label = (p.serving_size || '').trim() || (sq + ' g');
      servings.push({ label: '1 serving (' + label + ')', grams: sq, factor: sq / 100 });
    }
    servings.push({ label: '100 g', grams: 100, factor: 1 });
    servings.push({ label: '1 g', grams: 1, factor: 0.01 });

    return {
      id: 'off-' + p.code,
      name: name,
      brand: (p.brands || '').split(',')[0].trim() || undefined,
      source: 'off',
      barcode: p.code,
      per100: true,
      nutrients: nutrients,
      servings: servings,
      defaultServing: 0,
      nutriscore: p.nutriscore_grade || undefined,
      nova: p.nova_group || undefined,
      category: 'Open Food Facts',
    };
  }

  function fetchJSON(url) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = setTimeout(() => { if (ctrl) ctrl.abort(); }, TIMEOUT_MS);
    const opts = ctrl ? { signal: ctrl.signal } : {};
    return fetch(url, opts)
      .then(res => {
        clearTimeout(timer);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .catch(err => { clearTimeout(timer); throw err; });
  }

  /** Text search. Resolves to [] on any failure — the local database still works. */
  function search(query, pageSize) {
    const q = query.trim();
    if (q.length < 2) return Promise.resolve([]);
    const key = 's:' + q.toLowerCase();
    if (cache.has(key)) return Promise.resolve(cache.get(key));
    const url = SEARCH_URL + '?q=' + encodeURIComponent(q) +
      '&page_size=' + (pageSize || 25) + '&fields=' + FIELDS;
    return fetchJSON(url).then(data => {
      const hits = (data && (data.hits || data.products)) || [];
      const foods = hits.map(toFood).filter(Boolean);
      cache.set(key, foods);
      lastError = null;
      return foods;
    }).catch(err => {
      lastError = describe(err);
      return [];
    });
  }

  /** Barcode lookup. Resolves to null when not found or unreachable. */
  function byBarcode(code) {
    const clean = String(code).replace(/\D/g, '');
    if (!clean) return Promise.resolve(null);
    const key = 'b:' + clean;
    if (cache.has(key)) return Promise.resolve(cache.get(key));
    return fetchJSON(PRODUCT_URL + clean + '.json?fields=' + FIELDS).then(data => {
      const food = data && data.status === 1 ? toFood(data.product) : null;
      cache.set(key, food);
      lastError = food ? null : 'That barcode is not in the Open Food Facts database yet.';
      return food;
    }).catch(err => {
      lastError = describe(err);
      return null;
    });
  }

  function describe(err) {
    if (err && err.name === 'AbortError') return 'Open Food Facts timed out. Check your connection.';
    if (err && /HTTP 429/.test(err.message)) return 'Open Food Facts is rate-limiting requests. Try again shortly.';
    if (err && /HTTP 5/.test(err.message)) return 'Open Food Facts is temporarily unavailable.';
    // The search host sends no Access-Control-Allow-Origin, so browsers refuse
    // to hand the response back. Barcode lookup is on a host that does send it.
    return 'SEARCH_BLOCKED';
  }

  const SEARCH_BLOCKED_TEXT =
    'Open Food Facts text search cannot be read by a browser — their search server does not send the ' +
    'permission header (CORS) that browsers require, so the request is refused no matter what. ' +
    'Barcode lookup runs on a different server that does allow it, and works normally.';

  return {
    search: search,
    byBarcode: byBarcode,
    lastError: () => lastError,
    lastErrorText: () => (lastError === 'SEARCH_BLOCKED' ? SEARCH_BLOCKED_TEXT : lastError),
    searchBlocked: () => lastError === 'SEARCH_BLOCKED',
    available: () => typeof fetch === 'function',
  };
})();

/* ---------- Barcode scanning ----------
   Uses the platform BarcodeDetector API where the browser provides it.
   Chrome/Edge ship it on Android, ChromeOS and macOS; on Windows desktop it is
   usually absent, so the scanner falls back to typing the number by hand. */
const Scanner = (function () {
  'use strict';
  let stream = null, detector = null, raf = 0;

  const supported = () => typeof window.BarcodeDetector === 'function';

  function start(videoEl, onCode, onError) {
    if (!supported()) { onError('This browser cannot scan barcodes. Type the number instead.'); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      onError('No camera access available. Type the number instead.'); return;
    }
    try {
      detector = new window.BarcodeDetector({
        formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'],
      });
    } catch (e) { onError('Barcode formats unsupported here. Type the number instead.'); return; }

    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
      .then(s => {
        stream = s;
        videoEl.srcObject = s;
        videoEl.play();
        const tick = () => {
          if (!stream) return;
          detector.detect(videoEl)
            .then(codes => {
              if (codes && codes.length) { onCode(codes[0].rawValue); stop(); }
              else raf = requestAnimationFrame(tick);
            })
            .catch(() => { raf = requestAnimationFrame(tick); });
        };
        raf = requestAnimationFrame(tick);
      })
      .catch(() => onError('Camera permission was denied. Type the number instead.'));
  }

  function stop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
  }

  return { supported: supported, start: start, stop: stop };
})();
