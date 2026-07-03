/* ============================================================
   Changuito · capa de datos local (localStorage)
   ============================================================ */
const DB = (() => {
  const K = {
    profile: 'changuito.profile',
    carts: 'changuito.carts',
    history: 'changuito.history',
    flags: 'changuito.flags'
  };

  const load = (key, fallback) => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch { return fallback; }
  };
  const save = (key, value) => {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* almacenamiento lleno */ }
  };

  const uid = (len = 10) => {
    let s = '';
    while (s.length < len) s += Math.random().toString(36).slice(2);
    return s.slice(0, len);
  };

  /* ---------- Perfil ---------- */
  function getProfile() {
    let p = load(K.profile, null);
    if (!p) { p = { uid: uid(14), name: '' }; save(K.profile, p); }
    return p;
  }
  function setName(name) {
    const p = getProfile();
    p.name = (name || '').trim().slice(0, 24);
    save(K.profile, p);
    return p;
  }

  /* ---------- Flags (avisos vistos, etc.) ---------- */
  const getFlag = (f) => !!load(K.flags, {})[f];
  const setFlag = (f, v = true) => { const o = load(K.flags, {}); o[f] = v; save(K.flags, o); };

  /* ---------- Categorías ---------- */
  const CATEGORIES = [
    { id: 'frutas',     e: '🥦', name: 'Frutas y verduras' },
    { id: 'carnes',     e: '🥩', name: 'Carnes' },
    { id: 'fiambres',   e: '🧀', name: 'Fiambres' },
    { id: 'lacteos',    e: '🥛', name: 'Lácteos' },
    { id: 'panaderia',  e: '🍞', name: 'Panadería' },
    { id: 'almacen',    e: '🥫', name: 'Almacén' },
    { id: 'desayuno',   e: '🍪', name: 'Desayuno y dulces' },
    { id: 'bebidas',    e: '🧃', name: 'Bebidas' },
    { id: 'congelados', e: '🧊', name: 'Congelados' },
    { id: 'limpieza',   e: '🧼', name: 'Limpieza' },
    { id: 'perfumeria', e: '🧴', name: 'Perfumería' },
    { id: 'mascotas',   e: '🐶', name: 'Mascotas' },
    { id: 'bebes',      e: '👶', name: 'Bebés' },
    { id: 'hogar',      e: '🏠', name: 'Hogar y bazar' },
    { id: 'otros',      e: '📦', name: 'Otros' }
  ];
  const catById = (id) => CATEGORIES.find((c) => c.id === id) || CATEGORIES[CATEGORIES.length - 1];

  const KEYWORDS = {
    frutas: ['manzana', 'banana', 'naranja', 'mandarina', 'limon', 'pera', 'uva', 'frutilla', 'anana', 'kiwi', 'palta', 'tomate', 'lechuga', 'cebolla', 'papa', 'batata', 'zanahoria', 'zapallo', 'zapallito', 'calabaza', 'morron', 'pimiento', 'ajo', 'apio', 'espinaca', 'acelga', 'brocoli', 'coliflor', 'pepino', 'berenjena', 'choclo', 'rucula', 'perejil', 'verdeo', 'repollo', 'radicheta', 'durazno', 'ciruela', 'sandia', 'melon', 'fruta', 'verdura'],
    carnes: ['carne', 'pollo', 'milanesa', 'bife', 'asado', 'vacio', 'matambre', 'costilla', 'chorizo', 'morcilla', 'hamburguesa', 'cerdo', 'bondiola', 'pechuga', 'pata muslo', 'picada', 'molida', 'pescado', 'merluza', 'atun fresco', 'salmon', 'nalga', 'cuadril', 'roast beef', 'osobuco', 'chinchulin', 'riñon', 'pollo entero', 'suprema'],
    fiambres: ['jamon', 'queso', 'salame', 'mortadela', 'bondiola feteada', 'pategras', 'cremoso', 'port salut', 'provoleta', 'muzzarella', 'mozzarella', 'reggianito', 'sardo', 'fiambre', 'paleta', 'salchichon', 'longaniza'],
    lacteos: ['leche', 'yogur', 'yogurt', 'manteca', 'crema', 'ricota', 'casancrem', 'finlandia', 'danonino', 'actimel', 'serenisima', 'sancor', 'queso untable', 'leche cultivada', 'dulce de leche', 'huevo', 'huevos'],
    panaderia: ['pan', 'facturas', 'medialunas', 'criollitos', 'bizcochos', 'pan lactal', 'lactal', 'hamburguesa pan', 'pan rallado', 'rebozador', 'tortilla', 'prepizza', 'grisines', 'tostadas', 'budin', 'magdalena', 'vainillas'],
    almacen: ['arroz', 'fideos', 'polenta', 'harina', 'aceite', 'vinagre', 'aceto', 'sal', 'azucar', 'yerba', 'mate cocido', 'te ', 'cafe', 'lenteja', 'garbanzo', 'poroto', 'arveja', 'choclo lata', 'atun', 'caballa', 'sardina', 'tomate lata', 'pure de tomate', 'salsa', 'mayonesa', 'ketchup', 'mostaza', 'condimento', 'oregano', 'pimienta', 'caldo', 'sopa', 'gelatina', 'flan', 'levadura', 'snack', 'papas fritas', 'mani', 'aceituna', 'pickles', 'miel', 'mermelada', 'enlatado', 'conserva', 'fideo', 'ñoquis', 'ravioles', 'tapa empanada', 'tapa pascualina', 'tapas de'],
    desayuno: ['galletita', 'galletas', 'cereal', 'avena', 'granola', 'cacao', 'nesquik', 'toddy', 'chocolate', 'alfajor', 'caramelo', 'chicle', 'golosina', 'turron', 'barrita', 'bizcochitos', 'oreo', 'pepitos', 'azucar impalpable', 'dulce', 'postre'],
    bebidas: ['agua', 'soda', 'gaseosa', 'coca', 'sprite', 'fanta', 'manaos', 'jugo', 'cerveza', 'vino', 'fernet', 'aperitivo', 'gancia', 'campari', 'whisky', 'vodka', 'gin', 'sidra', 'energizante', 'speed', 'red bull', 'isotonica', 'gatorade', 'powerade', 'te helado', 'terma', 'amargo'],
    congelados: ['helado', 'congelado', 'patitas', 'nuggets', 'papas congeladas', 'verduras congeladas', 'hielo', 'empanada congelada', 'pizza congelada'],
    limpieza: ['lavandina', 'detergente', 'jabon en polvo', 'jabon liquido', 'suavizante', 'limpiador', 'desengrasante', 'esponja', 'trapo', 'rejilla', 'escoba', 'bolsa residuo', 'bolsas de residuo', 'papel film', 'papel aluminio', 'servilleta', 'rollo de cocina', 'insecticida', 'lustramuebles', 'desodorante de ambiente', 'lysoform', 'poett', 'cif', 'ayudin'],
    perfumeria: ['shampoo', 'acondicionador', 'jabon de tocador', 'pasta dental', 'dentifrico', 'cepillo de dientes', 'desodorante', 'antitranspirante', 'crema de enjuague', 'toallitas', 'algodon', 'hisopos', 'papel higienico', 'maquinita', 'afeitar', 'crema corporal', 'protector solar', 'perfume', 'colonia', 'talco', 'alcohol', 'curitas'],
    mascotas: ['alimento perro', 'alimento gato', 'balanceado', 'piedritas', 'dog chow', 'cat chow', 'whiskas', 'pedigree', 'hueso', 'antipulgas', 'perro', 'gato'],
    bebes: ['pañal', 'pañales', 'leche infantil', 'nan ', 'papilla', 'oleo calcareo', 'chupete', 'mamadera', 'toallitas humedas'],
    hogar: ['pila', 'pilas', 'lamparita', 'foco', 'vela', 'fosforo', 'encendedor', 'vaso', 'plato', 'cubierto', 'tupper', 'termo', 'mate ', 'bombilla', 'carbon', 'leña']
  };

  function guessCategory(name) {
    const n = ' ' + (name || '').toLowerCase()
      .normalize('NFD').replace(/[̀-ͯ]/g, '') + ' ';
    for (const [cat, words] of Object.entries(KEYWORDS)) {
      for (const w of words) {
        if (n.includes(w.normalize('NFD').replace(/[̀-ͯ]/g, ''))) return cat;
      }
    }
    return 'otros';
  }

  /* ---------- Carritos ---------- */
  function listCarts() { return load(K.carts, []); }
  function saveCarts(carts) { save(K.carts, carts); }

  function getCart(id) { return listCarts().find((c) => c.id === id) || null; }

  function upsertCart(cart) {
    const carts = listCarts();
    const i = carts.findIndex((c) => c.id === cart.id);
    cart.updatedAt = Date.now();
    if (i >= 0) carts[i] = cart; else carts.unshift(cart);
    saveCarts(carts);
    return cart;
  }

  function deleteCart(id) {
    saveCarts(listCarts().filter((c) => c.id !== id));
  }

  function newCart(name) {
    return {
      id: uid(12),
      name: (name || 'Mi carrito').trim().slice(0, 40),
      createdAt: Date.now(),
      updatedAt: Date.now(),
      items: [],
      discount: null,          // { type: 'percent'|'amount', value }
      completedAt: null,
      shared: null             // código si es un carrito en vivo
    };
  }

  function newItem(data) {
    return {
      id: uid(10),
      name: (data.name || '').trim().slice(0, 60),
      qty: data.qty > 0 ? data.qty : 1,
      unit: data.unit || 'u',
      category: data.category || guessCategory(data.name),
      notes: (data.notes || '').trim().slice(0, 120),
      estPrice: data.estPrice ?? null,   // precio estimado (opcional)
      price: data.price ?? null,         // precio real cargado en el súper
      priceMode: data.priceMode || 'unit', // 'unit' = por unidad · 'total' = total del renglón
      status: data.status || 'pending',  // pending | found | missing
      addedBy: data.addedBy || null,
      foundBy: data.foundBy || null,
      createdAt: Date.now()
    };
  }

  function duplicateCart(cart, { reset = true } = {}) {
    const copy = newCart(cart.name.replace(/ \(copia\)$/, '') + (reset ? '' : ' (copia)'));
    copy.items = cart.items.map((it) => ({
      ...it,
      id: uid(10),
      status: reset ? 'pending' : it.status,
      price: reset ? null : it.price,
      foundBy: null,
      estPrice: it.price != null && reset ? toUnitPrice(it) : it.estPrice
    }));
    copy.discount = reset ? null : cart.discount;
    return copy;
  }

  function toUnitPrice(item) {
    if (item.price == null) return null;
    if (item.priceMode === 'total' && item.qty > 0) return round2(item.price / item.qty);
    return item.price;
  }

  /* ---------- Historial de productos (autocompletar) ---------- */
  function normName(name) {
    return (name || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  }

  function recordUse(item) {
    if (!item.name) return;
    const h = load(K.history, {});
    const key = normName(item.name);
    const prev = h[key] || { uses: 0 };
    h[key] = {
      name: item.name.trim(),
      category: item.category,
      unit: item.unit,
      notes: item.notes || prev.notes || '',
      lastPrice: toUnitPrice(item) ?? item.estPrice ?? prev.lastPrice ?? null,
      uses: (prev.uses || 0) + 1,
      lastUsed: Date.now()
    };
    // limitar a 400 entradas
    const keys = Object.keys(h);
    if (keys.length > 400) {
      keys.sort((a, b) => (h[a].lastUsed || 0) - (h[b].lastUsed || 0));
      keys.slice(0, keys.length - 400).forEach((k) => delete h[k]);
    }
    save(K.history, h);
  }

  function recordPrice(item) {
    if (!item.name || item.price == null) return;
    const h = load(K.history, {});
    const key = normName(item.name);
    if (h[key]) { h[key].lastPrice = toUnitPrice(item); h[key].lastUsed = Date.now(); save(K.history, h); }
    else recordUse(item);
  }

  function suggest(prefix, limit = 5) {
    const q = normName(prefix);
    if (!q) return [];
    const h = load(K.history, {});
    return Object.values(h)
      .filter((e) => normName(e.name).includes(q))
      .sort((a, b) => (b.uses - a.uses) || (b.lastUsed - a.lastUsed))
      .slice(0, limit);
  }

  /* ---------- Totales ---------- */
  function round2(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }

  function lineTotal(item) {
    // Total del renglón usando el precio real; si no hay, cae al estimado.
    const p = item.price != null ? item.price : item.estPrice;
    if (p == null) return { amount: 0, est: item.price == null && item.estPrice != null, none: item.price == null && item.estPrice == null };
    const amount = item.priceMode === 'total' && item.price != null ? p : p * item.qty;
    return { amount: round2(amount), est: item.price == null, none: false };
  }

  function totals(cart) {
    const items = cart.items || [];
    const found = items.filter((i) => i.status === 'found');
    const pending = items.filter((i) => i.status === 'pending');
    const missing = items.filter((i) => i.status === 'missing');

    let subtotal = 0, hasEst = false, noPrice = 0;
    for (const it of found) {
      const lt = lineTotal(it);
      subtotal += lt.amount;
      if (lt.est) hasEst = true;
      if (lt.none) noPrice++;
    }
    subtotal = round2(subtotal);

    let estTotal = 0;
    for (const it of items) {
      if (it.status === 'missing') continue;
      const p = it.estPrice != null ? it.estPrice : (it.price != null && it.priceMode !== 'total' ? it.price : null);
      if (p != null) estTotal += p * it.qty;
      else if (it.price != null && it.priceMode === 'total') estTotal += it.price;
    }
    estTotal = round2(estTotal);

    let discountAmount = 0;
    const d = cart.discount;
    if (d && d.value > 0) {
      discountAmount = d.type === 'percent' ? subtotal * Math.min(d.value, 100) / 100 : Math.min(d.value, subtotal);
      discountAmount = round2(discountAmount);
    }
    const finalTotal = round2(Math.max(0, subtotal - discountAmount));

    return {
      count: items.length,
      found: found.length,
      pending: pending.length,
      missing: missing.length,
      subtotal, hasEst, noPrice, estTotal, discountAmount, finalTotal
    };
  }

  /* ---------- Formato ---------- */
  const nf = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  const money = (n) => '$ ' + nf.format(n ?? 0);
  const num = (n) => nf.format(n ?? 0);

  function parseNum(str) {
    if (typeof str === 'number') return isFinite(str) ? str : null;
    if (!str) return null;
    const clean = String(str).trim().replace(/\$|\s/g, '').replace(/\./g, (m, i, s) => (s.includes(',') ? '' : m)).replace(',', '.');
    const n = parseFloat(clean);
    return isFinite(n) && n >= 0 ? n : null;
  }

  function relTime(ts) {
    if (!ts) return '';
    const d = Date.now() - ts;
    const min = Math.floor(d / 60000);
    if (min < 1) return 'recién';
    if (min < 60) return `hace ${min} min`;
    const h = Math.floor(min / 60);
    if (h < 24) return `hace ${h} h`;
    const days = Math.floor(h / 24);
    if (days === 1) return 'ayer';
    if (days < 30) return `hace ${days} días`;
    return new Date(ts).toLocaleDateString('es-AR', { day: 'numeric', month: 'short' });
  }

  const UNITS = ['u', 'kg', 'g', 'L', 'ml', 'pack', 'doc'];

  return {
    uid, getProfile, setName, getFlag, setFlag,
    CATEGORIES, catById, guessCategory, UNITS,
    listCarts, getCart, upsertCart, deleteCart, newCart, newItem, duplicateCart,
    recordUse, recordPrice, suggest,
    totals, lineTotal, toUnitPrice, round2, money, num, parseNum, relTime, normName
  };
})();
