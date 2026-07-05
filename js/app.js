/* ============================================================
   Changuito · lógica de la app
   ============================================================ */
(() => {
  'use strict';

  /* ---------------- Helpers básicos ---------------- */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const screen = () => $('#screen');
  const sheetRoot = () => $('#sheet-root');

  const esc = (s) => String(s ?? '')
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;');

  const buzz = (ms = 35) => { try { navigator.vibrate && navigator.vibrate(ms); } catch { } };

  const REPO_URL = 'https://github.com/tejadafacundo23/Carrito';

  /* ---------------- Estado ---------------- */
  const S = {
    route: { view: 'home' },
    cart: null,            // carrito abierto (local o espejo del compartido)
    tab: 'lista',
    watching: null,        // { code, unsub }
    prevShared: {},        // últimos items vistos por código (para avisos)
    deferredInstall: null,
    suggOpen: false,
    stickyFound: new Set(), // recién marcados en Pendientes: se quedan a la vista para cargar precio
    lastTabKey: null
  };

  const profile = () => DB.getProfile();
  const myName = () => profile().name || 'Alguien';
  const myUid = () => (S.cart && S.cart.shared && Cloud.ready && Cloud.uid) ? Cloud.uid : profile().uid;
  const isShared = () => !!(S.cart && S.cart.shared);

  /* ---------------- Toasts ---------------- */
  function toast(msg, opts = {}) {
    const box = $('#toasts');
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = `<span>${msg}</span>${opts.undo ? '<button>Deshacer</button>' : ''}`;
    if (opts.undo) {
      $('button', el).addEventListener('click', () => { el.remove(); opts.undo(); });
    }
    box.appendChild(el);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; setTimeout(() => el.remove(), 320); },
      opts.undo ? 5200 : 3200);
  }

  /* ---------------- Sheets (paneles inferiores) ---------------- */
  // El timer de limpieza se guarda para poder cancelarlo si se abre otra hoja
  // enseguida (menú → compartir, menú → confirmar…); si no, borraba la nueva.
  let sheetClearTimer = null;

  function openSheet(html, { cta = '' } = {}) {
    if (sheetClearTimer) { clearTimeout(sheetClearTimer); sheetClearTimer = null; }
    const root = sheetRoot();
    root.innerHTML = `
      <div class="backdrop" data-act="sheet-close"></div>
      <div class="sheet" role="dialog" aria-modal="true">
        <div class="grab"></div>
        <button class="sheet-x" data-act="sheet-close" aria-label="Cerrar">✕</button>
        <div class="sheet-body">${html}</div>
        ${cta ? `<div class="sheet-cta">${cta}</div>` : ''}
      </div>`;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const bd = $('.backdrop', root), sh = $('.sheet', root);
      if (bd) bd.classList.add('show');
      if (sh) sh.classList.add('show');
    }));
    return $('.sheet', root);
  }

  function closeSheet() {
    const root = sheetRoot();
    const sh = $('.sheet', root), bd = $('.backdrop', root);
    if (!sh) return;
    sh.classList.remove('show');
    bd && bd.classList.remove('show');
    if (sheetClearTimer) clearTimeout(sheetClearTimer);
    sheetClearTimer = setTimeout(() => { root.innerHTML = ''; sheetClearTimer = null; }, 240);
  }

  function confirmSheet({ title, msg, okLabel = 'Confirmar', danger = true }) {
    return new Promise((resolve) => {
      const sh = openSheet(`
        <h2>${esc(title)}</h2>
        <p class="subtle">${esc(msg)}</p>`, {
        cta: `
          <button class="btn" data-x="no">Cancelar</button>
          <button class="btn ${danger ? 'danger' : 'primary'}" data-x="yes">${esc(okLabel)}</button>`
      });
      sh.addEventListener('click', (e) => {
        const b = e.target.closest('[data-x]');
        if (!b) return;
        closeSheet();
        resolve(b.dataset.x === 'yes');
      });
    });
  }

  /* ---------------- Compartir / copiar ---------------- */
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; }
    catch {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); return true; }
      catch { return false; }
      finally { ta.remove(); }
    }
  }

  async function shareOrCopy({ title, text, url }) {
    if (navigator.share) {
      try { await navigator.share({ title, text, url }); return; }
      catch (e) { if (e && e.name === 'AbortError') return; }
    }
    const ok = await copyText(url ? (text ? text + '\n' + url : url) : text);
    toast(ok ? '📋 Copiado al portapapeles' : 'No se pudo copiar');
  }

  /* ---------------- Empaquetar carrito en un link ---------------- */
  const b64url = {
    enc(bytes) {
      let bin = '';
      for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      return btoa(bin).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
    },
    dec(str) {
      const bin = atob(str.replaceAll('-', '+').replaceAll('_', '/'));
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return bytes;
    }
  };

  async function packCart(cart) {
    const payload = {
      v: 1,
      name: cart.name,
      items: cart.items.map((i) => ({
        n: i.name, q: i.qty, u: i.unit, c: i.category, o: i.notes || undefined,
        e: i.estPrice ?? DB.toUnitPrice(i) ?? undefined
      }))
    };
    const bytes = new TextEncoder().encode(JSON.stringify(payload));
    if (window.CompressionStream) {
      try {
        const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'));
        const packed = new Uint8Array(await new Response(stream).arrayBuffer());
        return 'z.' + b64url.enc(packed);
      } catch { }
    }
    return 'p.' + b64url.enc(bytes);
  }

  async function unpackCart(str) {
    const dot = str.indexOf('.');
    const mode = str.slice(0, dot), data = b64url.dec(str.slice(dot + 1));
    let bytes = data;
    if (mode === 'z') {
      const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      bytes = new Uint8Array(await new Response(stream).arrayBuffer());
    }
    const payload = JSON.parse(new TextDecoder().decode(bytes));
    if (!payload || payload.v !== 1 || !Array.isArray(payload.items)) throw new Error('formato');
    return payload;
  }

  /* ---------------- Operaciones sobre el carrito abierto ---------------- */
  const by = () => ({ uid: myUid(), name: myName() });

  function saveLocal() {
    if (!isShared()) DB.upsertCart(S.cart);
  }

  function cloudErr(err) {
    console.error(err);
    toast('⚠️ No se pudo sincronizar. Revisá tu conexión.');
  }

  const Ops = {
    addItem(data) {
      const item = DB.newItem({ ...data, addedBy: by() });
      DB.recordUse(item);
      S.cart.items.push(item);
      if (isShared()) Cloud.setItem(S.cart.shared, item).catch(cloudErr);
      else saveLocal();
      return item;
    },
    updateItem(id, fields) {
      const it = S.cart.items.find((i) => i.id === id);
      if (!it) return;
      Object.assign(it, fields);
      if (fields.name || fields.category || fields.notes) DB.recordUse(it);
      if ('price' in fields && it.price != null) DB.recordPrice(it);
      if (isShared()) Cloud.patchItem(S.cart.shared, id, fields).catch(cloudErr);
      else saveLocal();
    },
    setStatus(id, status) {
      const fields = { status, statusBy: status === 'pending' ? null : by() };
      this.updateItem(id, fields);
    },
    removeItem(id) {
      const idx = S.cart.items.findIndex((i) => i.id === id);
      if (idx < 0) return;
      const [item] = S.cart.items.splice(idx, 1);
      const ref = { id: S.cart.id, shared: S.cart.shared };
      if (isShared()) Cloud.removeItem(S.cart.shared, id).catch(cloudErr);
      else saveLocal();
      renderRoute();
      toast(`🗑 Sacaste ${esc(item.name)}`, {
        undo: () => restoreItem(ref, item, idx)
      });
    },
    setMeta(fields) {
      Object.assign(S.cart, fields);
      if (isShared()) Cloud.setMeta(S.cart.shared, fields).catch(cloudErr);
      else saveLocal();
    }
  };

  /* Deshacer que funciona aunque hayas navegado a otra pantalla */
  function restoreItem(ref, item, idx) {
    if (ref.shared) {
      Cloud.setItem(ref.shared, item).catch(cloudErr);
      if (S.cart && S.cart.id === ref.id) S.cart.items.splice(Math.min(idx, S.cart.items.length), 0, item);
    } else {
      const c = DB.getCart(ref.id);
      if (!c) return;
      c.items.splice(Math.min(idx, c.items.length), 0, item);
      DB.upsertCart(c);
      if (S.cart && S.cart.id === ref.id) S.cart = c;
    }
    renderRoute();
  }

  function patchItemAnywhere(ref, itemId, fields) {
    if (ref.shared) {
      Cloud.patchItem(ref.shared, itemId, fields).catch(cloudErr);
      if (S.cart && S.cart.id === ref.id) {
        const it = S.cart.items.find((i) => i.id === itemId);
        if (it) Object.assign(it, fields);
      }
    } else {
      const c = DB.getCart(ref.id);
      if (!c) return;
      const it = c.items.find((i) => i.id === itemId);
      if (!it) return;
      Object.assign(it, fields);
      DB.upsertCart(c);
      if (S.cart && S.cart.id === ref.id) S.cart = c;
    }
    renderRoute();
  }

  /* ---------------- Carritos compartidos: stub local + watch ---------------- */
  function saveSharedStub(cart) {
    const stub = {
      id: cart.shared, shared: cart.shared, name: cart.name,
      createdAt: cart.createdAt, updatedAt: Date.now(),
      items: cart.items, discount: cart.discount || null,
      completedAt: cart.completedAt || null,
      members: cart.members || {}, createdBy: cart.createdBy || null
    };
    DB.upsertCart(stub);
  }

  function stopWatching() {
    if (S.watching) { try { S.watching.unsub(); } catch { } S.watching = null; }
  }

  function diffSharedToasts(code, next) {
    const prev = S.prevShared[code];
    const me = Cloud.uid;
    if (prev && me) {
      const prevMap = new Map(prev.map((i) => [i.id, i]));
      for (const it of next.items) {
        const old = prevMap.get(it.id);
        const actor = it.statusBy && it.statusBy.uid !== me ? it.statusBy.name : null;
        if (!old) {
          if (it.addedBy && it.addedBy.uid !== me) { toast(`➕ ${esc(it.addedBy.name)} agregó ${esc(it.name)}`); buzz(20); }
        } else if (old.status !== it.status && actor) {
          if (it.status === 'found') { toast(`🛒 ${esc(actor)} puso ${esc(it.name)} en el changuito`); buzz(20); }
          else if (it.status === 'missing') { toast(`🚫 ${esc(actor)} marcó que no había ${esc(it.name)}`); buzz(20); }
        }
      }
    }
    S.prevShared[code] = next.items.map((i) => ({ id: i.id, status: i.status, statusBy: i.statusBy }));
  }

  async function watchShared(code) {
    if (S.watching && S.watching.code === code) return;
    stopWatching();
    try { await Cloud.init(); } catch { toast('⚠️ No se pudo conectar a la nube'); return; }
    const unsub = Cloud.watch(code, (cart) => {
      if (!cart) {
        stopWatching();
        DB.deleteCart(code);
        if (S.route.view === 'cart' && S.route.id === code) {
          toast('Este carrito compartido fue eliminado');
          nav('#/');
        }
        return;
      }
      diffSharedToasts(code, cart);
      saveSharedStub(cart);
      if (S.route.view === 'cart' && S.route.id === code) {
        S.cart = cart;
        renderRoute(true);
      }
    }, () => toast('⚠️ Problema de conexión con el carrito compartido'));
    S.watching = { code, unsub };
  }

  /* ---------------- Navegación ---------------- */
  function nav(hash) {
    if (location.hash === hash) renderRoute();
    else location.hash = hash;
  }

  function parseRoute() {
    const h = location.hash || '#/';
    let m = h.match(/^#\/cart\/([^/]+)(?:\/(lista|pendientes|caja))?$/);
    if (m) return { view: 'cart', id: m[1], tab: m[2] || 'lista' };
    return { view: 'home' };
  }

  function renderRoute(soft = false) {
    S.route = parseRoute();
    if (S.route.view === 'cart') {
      const cart = DB.getCart(S.route.id);
      if (!cart) { nav('#/'); return; }
      if (!soft || !S.cart || S.cart.id !== cart.id) S.cart = cart;
      S.tab = S.route.tab;
      if (cart.shared) watchShared(cart.shared);
      else stopWatching();
      renderCartScreen();
    } else {
      stopWatching();
      S.cart = null;
      S.stickyFound.clear();
      S.lastTabKey = null;
      renderHome();
    }
  }

  /* ================================================================
     PANTALLA: HOME
     ================================================================ */
  function cartCard(c) {
    const t = DB.totals(c);
    const total = t.subtotal > 0 ? t.finalTotal : t.estTotal;
    const totalLbl = t.subtotal > 0 ? DB.money(t.finalTotal) : (t.estTotal > 0 ? '≈ ' + DB.money(t.estTotal) : '');
    const shared = c.shared ? `<span class="badge">👥 ${Object.keys(c.members || {}).length || 2}</span>` : '';
    const done = c.completedAt ? '<span class="badge gray">🧾 finalizada</span>' : '';
    const pct = t.count ? Math.round((t.found + t.missing) / t.count * 100) : 0;
    return `
      <div class="cart-card ${c.completedAt ? 'done' : ''}" data-act="open-cart" data-id="${c.id}" role="button" tabindex="0">
        <div class="row1">
          <div class="cname">${esc(c.name)}</div>
          ${total > 0 ? `<div class="total">${totalLbl}</div>` : ''}
          <button class="iconbtn plain kebab" data-act="cart-menu" data-id="${c.id}" aria-label="Opciones">⋯</button>
        </div>
        <div class="meta">
          <span>${t.count} producto${t.count === 1 ? '' : 's'}</span>
          ${t.found ? `<span>· ${t.found} en el changuito</span>` : ''}
          ${t.missing ? `<span>· ${t.missing} no había</span>` : ''}
          ${shared} ${done}
          <span style="margin-left:auto">${DB.relTime(c.updatedAt)}</span>
        </div>
        ${t.count ? `<div class="progress"><div style="width:${pct}%"></div></div>` : ''}
      </div>`;
  }

  function renderHome() {
    const carts = DB.listCarts();
    const active = carts.filter((c) => !c.completedAt);
    const done = carts.filter((c) => c.completedAt);
    const showDone = DB.getFlag('showDone');

    const notices = [];
    if (S.deferredInstall && !DB.getFlag('installDismissed')) {
      notices.push(`
        <div class="notice"><span class="e">📲</span>
          <span><b>Instalá Changuito</b> en tu teléfono para tenerla como una app más.
          <button class="btn soft small" style="margin-top:8px" data-act="install">Instalar</button></span>
          <button class="close" data-act="dismiss-notice" data-flag="installDismissed">✕</button>
        </div>`);
    } else if (isIOS() && !isStandalone() && !DB.getFlag('iosInstallDismissed')) {
      notices.push(`
        <div class="notice"><span class="e">📲</span>
          <span><b>Instalala en tu iPhone:</b> tocá <b>Compartir</b> (⬆️) y elegí <b>“Agregar a inicio”</b>.</span>
          <button class="close" data-act="dismiss-notice" data-flag="iosInstallDismissed">✕</button>
        </div>`);
    }

    screen().innerHTML = `
      <div class="topbar">
        <div class="brand">
          <img src="icons/icon-192.png" alt="">
          <div><h1>Changuito</h1><small>Tus listas para el súper</small></div>
        </div>
        <button class="iconbtn" data-act="profile" aria-label="Mi nombre">👤</button>
      </div>
      <div class="content">
        ${notices.join('')}
        ${active.length ? `<div class="section-label">Mis carritos</div>` : ''}
        ${active.map(cartCard).join('')}
        ${!carts.length ? `
          <div class="empty">
            <div class="big">🛒</div>
            <h3>Todavía no hay carritos</h3>
            <p>Creá tu primer carrito y empezá a anotar lo que hay que comprar.</p>
          </div>` : ''}
        ${carts.length && !active.length ? `
          <div class="empty" style="padding:28px 24px 10px">
            <div class="big">✨</div>
            <p>Nada activo por ahora. Creá un carrito nuevo o duplicá una compra anterior 👇</p>
          </div>` : ''}
        ${Cloud.available ? `
          <button class="notice" style="width:100%;text-align:left" data-act="join-code">
            <span class="e">👥</span>
            <span><b>Unirme a un carrito compartido</b><br>Ingresá el código que te pasaron.</span>
          </button>` : ''}
        ${done.length ? `
          <div class="section-label">
            Compras anteriores (${done.length})
            <button data-act="toggle-done">${showDone ? 'ocultar ▲' : 'ver ▼'}</button>
          </div>
          ${showDone ? done.map(cartCard).join('') : ''}` : ''}
      </div>
      <button class="fab" data-act="new-cart"><span class="plus">+</span> Nuevo carrito</button>`;
  }

  /* ================================================================
     PANTALLA: CARRITO (tabs lista / pendientes / caja)
     ================================================================ */
  const fmtQty = (it) => it.unit === 'u' ? (it.qty === 1 ? '' : `×${DB.num(it.qty)}`) : `${DB.num(it.qty)} ${it.unit}`;
  const qtyPrefix = (it) => it.unit === 'u' ? `${DB.num(it.qty)}×` : `${DB.num(it.qty)}${it.unit}`;

  function itemRow(it, { big = false } = {}) {
    let right = '';
    if (it.status === 'found') {
      // el precio se carga acá mismo, sin abrir ninguna ventana (y es opcional)
      const val = it.price != null ? String(it.price) : '';
      const lt = DB.lineTotal(it);
      const subt = it.price != null && it.qty !== 1 && it.priceMode !== 'total'
        ? `<div class="subt">${fmtQty(it)} = ${DB.money(lt.amount)}</div>` : '';
      right = `<input class="pinline" data-pid="${it.id}" type="text" inputmode="decimal"
        placeholder="$ precio" value="${esc(val)}" aria-label="Precio de ${esc(it.name)}">${subt}`;
    } else if (it.status === 'pending' && it.estPrice != null) {
      right = `<span class="price est">≈ ${DB.money(DB.round2(it.estPrice * it.qty))}</span>`;
    }
    const byOther = isShared() && it.status !== 'pending' && it.statusBy && Cloud.uid && it.statusBy.uid !== Cloud.uid;
    const sub = [fmtQty(it), it.notes, byOther ? `✓ ${it.statusBy.name}` : '']
      .filter(Boolean).map(esc).join(' · ');
    const ringMark = it.status === 'found' ? '✓' : (it.status === 'missing' ? '✕' : '');
    return `
      <div class="item ${it.status} ${big ? 'bigrow' : ''}" data-id="${it.id}">
        <button class="check" data-act="check" data-id="${it.id}" aria-label="Marcar">
          <span class="ring">${ringMark}</span>
        </button>
        <div class="mid">
          <div class="name">${esc(it.name)}</div>
          ${sub ? `<div class="sub">${sub}</div>` : ''}
        </div>
        <div class="right">${right}</div>
        ${big && it.status === 'pending' ? `<button class="iconbtn plain nohay" data-act="mark-missing" data-id="${it.id}" aria-label="No había">🚫</button>` : ''}
        <button class="iconbtn plain edit" data-act="edit-item" data-id="${it.id}" aria-label="Editar ${esc(it.name)}">✏️</button>
      </div>`;
  }

  function groupByCategory(items) {
    const known = new Set(DB.CATEGORIES.map((c) => c.id));
    const groups = new Map();
    for (const it of items) {
      const cat = known.has(it.category) ? it.category : 'otros';
      if (!groups.has(cat)) groups.set(cat, []);
      groups.get(cat).push(it);
    }
    return DB.CATEGORIES.filter((c) => groups.has(c.id))
      .map((c) => ({ cat: c, items: groups.get(c.id) }));
  }

  function renderGroups(items, opts = {}) {
    if (!items.length) return '';
    return groupByCategory(items).map((g) => `
      <div class="group-title"><span>${g.cat.e}</span> ${esc(g.cat.name)}</div>
      ${g.items.map((it) => itemRow(it, opts)).join('')}`).join('');
  }

  function tabLista(cart) {
    const items = cart.items;
    return `
      <div class="addbar">
        <div class="box">
          <input id="addinput" type="text" placeholder="Agregar producto…" autocomplete="off" enterkeyhint="done">
          <button class="go" data-act="add-go" aria-label="Agregar">+</button>
        </div>
        <div id="suggest" class="suggest hidden"></div>
      </div>
      ${items.length ? renderGroups(items) : `
        <div class="empty">
          <div class="big">📝</div>
          <h3>Lista vacía</h3>
          <p>Escribí arriba lo que tenés que comprar: “leche”, “2 kg de milanesas”, lo que sea.</p>
        </div>`}`;
  }

  function tabPendientes(cart) {
    // los recién marcados se quedan a la vista (tachados) para cargarles el precio ahí mismo
    const pend = cart.items.filter((i) => i.status === 'pending'
      || (i.status === 'found' && S.stickyFound.has(i.id)));
    const missing = cart.items.filter((i) => i.status === 'missing');
    return `
      ${pend.length ? renderGroups(pend, { big: true }) : `
        <div class="empty">
          <div class="big">🎉</div>
          <h3>¡No queda nada pendiente!</h3>
          <p>${cart.items.length ? 'Ya está todo en el changuito. Pasá por la caja 🧾' : 'Agregá productos desde la pestaña Lista.'}</p>
        </div>`}
      ${missing.length ? `
        <div class="section-label">No había en el súper</div>
        ${missing.map((it) => itemRow(it)).join('')}
        <p class="compare">Tocá el círculo para devolverlos a pendientes.</p>` : ''}`;
  }

  function tabCaja(cart) {
    const t = DB.totals(cart);
    const found = cart.items.filter((i) => i.status === 'found');
    const missing = cart.items.filter((i) => i.status === 'missing');
    if (!found.length) {
      return `
        <div class="empty">
          <div class="big">🧾</div>
          <h3>La caja está esperando</h3>
          <p>A medida que marques productos como encontrados, acá vas a ver el total de la compra.</p>
        </div>`;
    }
    const d = cart.discount;
    const discountLbl = d && d.value > 0
      ? `Descuento ${d.type === 'percent' ? `(${DB.round2(d.value)}%)` : ''}`
      : null;
    return `
      ${t.noPrice ? `
        <button class="hintchip" data-act="goto-noprice">⚠️ ${t.noPrice} producto${t.noPrice === 1 ? '' : 's'} sin precio — tocá cada renglón para cargarlo</button>` : ''}
      <div class="panel">
        <h3>🛒 Lo que llevás (${found.length})</h3>
        ${found.map((it) => {
          const lt = DB.lineTotal(it);
          return `
            <div class="linerow tap" data-act="price-item" data-id="${it.id}">
              <span class="l-qty">${qtyPrefix(it)}</span>
              <span class="l-name">${esc(it.name)}${it.notes ? ` <small style="color:var(--muted)">· ${esc(it.notes)}</small>` : ''}</span>
              <span class="l-amt ${lt.est || lt.none ? 'est' : ''}">${lt.none ? 'cargar $' : (lt.est ? '≈ ' : '') + DB.money(lt.amount)}</span>
            </div>`;
        }).join('')}
      </div>
      <div class="panel">
        <div class="sumrow"><span>Subtotal${t.hasEst ? ' (con estimados)' : ''}</span><b>${DB.money(t.subtotal)}</b></div>
        ${discountLbl
          ? `<div class="sumrow linerow tap" data-act="discount" style="border:0;padding:6px 0"><span>🏷️ ${discountLbl}</span><span class="neg">− ${DB.money(t.discountAmount)}</span></div>`
          : `<button class="btn small soft" data-act="discount">🏷️ Agregar descuento</button>`}
        <div class="sumrow total"><span>Total</span><span>${DB.money(t.finalTotal)}</span></div>
        ${t.estTotal > 0 ? `<div class="compare">Estimado al armar la lista: ${DB.money(t.estTotal)} · ${t.finalTotal <= t.estTotal ? '👍 vas mejor' : '👀 te pasaste'} (${DB.money(DB.round2(Math.abs(t.finalTotal - t.estTotal)))})</div>` : ''}
      </div>
      ${missing.length ? `
        <div class="panel">
          <h3>🚫 No había (${missing.length})</h3>
          ${missing.map((it) => `<div class="linerow"><span class="l-qty">${qtyPrefix(it)}</span><span class="l-name" style="text-decoration:line-through;color:var(--muted)">${esc(it.name)}</span></div>`).join('')}
        </div>` : ''}
      <button class="btn soft" data-act="share-summary" style="margin-bottom:10px">📤 Compartir resumen</button>
      ${cart.completedAt
        ? `<button class="btn" data-act="reopen-cart">↩️ Reabrir compra</button>`
        : `<button class="btn primary" data-act="finish-cart">✅ Finalizar compra</button>`}`;
  }

  function totalbarParts(t) {
    const est = t.subtotal === 0 && t.estTotal > 0;
    return {
      lbl: est ? 'Estimado' : 'Total',
      amt: (est || t.hasEst ? '≈ ' : '') + DB.money(est ? t.estTotal : t.finalTotal),
      prog: `${t.found}/${t.count} en el changuito`
    };
  }

  function updateTotalbar() {
    if (!S.cart) return;
    const bar = $('.totalbar');
    if (!bar) return;
    const p = totalbarParts(DB.totals(S.cart));
    $('.lbl', bar).textContent = p.lbl;
    $('.amt', bar).textContent = p.amt;
    $('.prog', bar).textContent = p.prog;
  }

  /* Precio escrito directo en la fila: guarda sin re-dibujar (no pierde el foco) */
  const cloudPriceTimers = {};
  function inlinePrice(inp, flush) {
    const id = inp.dataset.pid;
    const it = S.cart && S.cart.items.find((i) => i.id === id);
    if (!it) return;
    const p = DB.parseNum(inp.value);
    it.price = p;
    it.priceMode = 'unit';
    if (isShared()) {
      clearTimeout(cloudPriceTimers[id]);
      const send = () => Cloud.patchItem(S.cart.shared, id, { price: p, priceMode: 'unit' }).catch(cloudErr);
      if (flush) send(); else cloudPriceTimers[id] = setTimeout(send, 600);
    } else {
      saveLocal();
    }
    if (flush && p != null) DB.recordPrice(it);
    updateTotalbar();
  }

  function renderCartScreen() {
    const cart = S.cart;
    const t = DB.totals(cart);
    const tb = totalbarParts(t);
    const addVal = $('#addinput') ? $('#addinput').value : '';
    const addFocus = document.activeElement && document.activeElement.id === 'addinput';
    const ae = document.activeElement;
    const keepP = ae && ae.classList && ae.classList.contains('pinline')
      ? { pid: ae.dataset.pid, value: ae.value, pos: ae.selectionStart } : null;

    // al cambiar de pestaña se limpia la lista de "recién marcados" de Pendientes
    const tabKey = `${cart.id}/${S.tab}`;
    if (S.lastTabKey !== tabKey) { S.stickyFound.clear(); S.lastTabKey = tabKey; }

    const members = cart.shared && cart.members
      ? Object.values(cart.members).map((n) => `<span class="m">${esc(n)}</span>`).join('')
      : '';

    const tabs = [
      { id: 'lista', e: '📝', label: 'Lista' },
      { id: 'pendientes', e: '🔎', label: 'Pendientes', n: t.pending },
      { id: 'caja', e: '🧾', label: 'Caja' }
    ];

    screen().innerHTML = `
      <div class="topbar">
        <button class="iconbtn" data-act="back" aria-label="Volver">‹</button>
        <div class="title">
          <button class="name-btn" data-act="rename-cart">${esc(cart.name)}</button>
          <small>${cart.shared ? `👥 compartido · código ${cart.shared}` : `${t.count} producto${t.count === 1 ? '' : 's'}`}${cart.completedAt ? ' · 🧾 finalizada' : ''}</small>
        </div>
        <button class="iconbtn" data-act="share-cart" aria-label="Compartir">📤</button>
        <button class="iconbtn" data-act="cart-menu" data-id="${cart.id}" aria-label="Opciones">⋯</button>
      </div>
      <div class="content">
        ${members ? `<div class="members">${members}</div>` : ''}
        ${S.tab === 'lista' ? tabLista(cart) : S.tab === 'pendientes' ? tabPendientes(cart) : tabCaja(cart)}
      </div>
      <div class="bottomdock">
        <div class="totalbar">
          <span class="lbl">${tb.lbl}</span>
          <span class="amt">${tb.amt}</span>
          <span class="prog">${tb.prog}</span>
        </div>
        <div class="tabbar">
          ${tabs.map((tb) => `
            <button class="${S.tab === tb.id ? 'active' : ''}" data-act="tab" data-tab="${tb.id}">
              <span class="ico">${tb.e}</span>${tb.label}
              ${tb.n ? `<span class="dotn">${tb.n}</span>` : ''}
            </button>`).join('')}
        </div>
      </div>`;

    if (S.tab === 'lista') {
      const inp = $('#addinput');
      inp.value = addVal;
      if (addFocus) { inp.focus(); inp.setSelectionRange(addVal.length, addVal.length); }
      inp.addEventListener('input', () => renderSuggest());
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); quickAdd(); }
      });
      if (addVal) renderSuggest();
    }

    // campos de precio dentro de cada fila
    $$('.pinline', screen()).forEach((pi) => {
      pi.addEventListener('input', () => inlinePrice(pi, false));
      pi.addEventListener('change', () => inlinePrice(pi, true));
    });
    if (keepP) {
      const pi = $(`.pinline[data-pid="${keepP.pid}"]`, screen());
      if (pi) {
        pi.value = keepP.value;
        pi.focus();
        try { pi.setSelectionRange(keepP.pos, keepP.pos); } catch { }
      }
    }
  }

  /* ---------------- Autocompletar / alta rápida ---------------- */
  function renderSuggest() {
    const inp = $('#addinput'), box = $('#suggest');
    if (!inp || !box) return;
    const q = inp.value.trim();
    if (!q) { box.classList.add('hidden'); box.innerHTML = ''; return; }
    const matches = DB.suggest(q, 4);
    const cat = DB.catById(DB.guessCategory(q));
    box.innerHTML = `
      <button data-act="sugg-new">
        <span>➕</span><span class="s-name">Agregar <b>«${esc(q)}»</b></span>
        <span class="s-meta">${cat.e} ${esc(cat.name)}</span>
      </button>
      <button data-act="sugg-details">
        <span>⚙️</span><span class="s-name">Agregar con detalles…</span>
        <span class="s-meta">marca, precio, cantidad</span>
      </button>
      ${matches.map((m, i) => `
        <button data-act="sugg-hist" data-i="${i}">
          <span>${DB.catById(m.category).e}</span>
          <span class="s-name">${esc(m.name)}${m.notes ? ` <small style="color:var(--muted)">· ${esc(m.notes)}</small>` : ''}</span>
          <span class="s-meta">${m.lastPrice != null ? '≈ ' + DB.money(m.lastPrice) : 'otras veces'}</span>
        </button>`).join('')}`;
    box.classList.remove('hidden');
    box._matches = matches;
  }

  function quickAdd(data) {
    const inp = $('#addinput');
    const q = inp ? inp.value.trim() : '';
    if (!data && !q) { openItemSheet(); return; }
    const item = Ops.addItem(data || { name: q, qty: 1 });
    buzz(15);
    if (inp) { inp.value = ''; }
    renderRoute(true);
    const ni = $('#addinput');
    if (ni) ni.focus();
    toast(`✔️ ${esc(item.name)} agregado`);
  }

  /* ================================================================
     SHEETS
     ================================================================ */

  /* ------- nombre de usuario ------- */
  function openNameSheet(firstRun = false) {
    const sh = openSheet(`
      <h2>${firstRun ? '¡Hola! 👋' : 'Tu nombre'}</h2>
      <p class="subtle">${firstRun
        ? 'Bienvenido a <b>Changuito</b>, tu app para armar las compras del súper. ¿Cómo te llamás? Se usa para los carritos compartidos.'
        : 'Así te van a ver los demás en los carritos compartidos.'}</p>
      <div class="field"><input id="f-name" type="text" maxlength="24" placeholder="Tu nombre" value="${esc(profile().name)}"></div>
      <p class="subtle" style="margin:0"><a href="privacy.html" target="_blank" rel="noopener" style="color:var(--accent-text)">Política de privacidad</a></p>`, {
      cta: `
        ${firstRun ? '<button class="btn" data-x="skip">Después</button>' : '<button class="btn" data-x="skip">Cancelar</button>'}
        <button class="btn primary" data-x="ok">Guardar</button>`
    });
    DB.setFlag('askedName');
    const done = (save) => {
      if (save) {
        DB.setName($('#f-name', sh).value);
        toast(`¡Listo, ${esc(myName())}! 🛒`);
      }
      closeSheet();
    };
    sh.addEventListener('click', (e) => {
      const b = e.target.closest('[data-x]');
      if (b) done(b.dataset.x === 'ok');
    });
    $('#f-name', sh).addEventListener('keydown', (e) => { if (e.key === 'Enter') done(true); });
    if (firstRun) setTimeout(() => $('#f-name', sh).focus(), 300);
  }

  /* ------- nuevo carrito / renombrar ------- */
  function openNewCartSheet() {
    const ideas = ['Súper semanal', 'Verdulería', 'Asado del finde', 'Farmacia', 'Compra del mes'];
    const sh = openSheet(`
      <h2>Nuevo carrito 🛒</h2>
      <div class="field">
        <label>Nombre</label>
        <input id="f-cname" type="text" maxlength="40" placeholder="Ej: Súper semanal">
      </div>
      <div class="chips" style="margin-bottom:6px">
        ${ideas.map((n) => `<button class="chip" data-idea="${esc(n)}">${esc(n)}</button>`).join('')}
      </div>`, {
      cta: '<button class="btn primary" data-x="ok">Crear carrito</button>'
    });
    const create = () => {
      const name = $('#f-cname', sh).value.trim() || 'Mi carrito';
      const cart = DB.upsertCart(DB.newCart(name));
      closeSheet();
      nav(`#/cart/${cart.id}`);
    };
    sh.addEventListener('click', (e) => {
      const idea = e.target.closest('[data-idea]');
      if (idea) { $('#f-cname', sh).value = idea.dataset.idea; return; }
      if (e.target.closest('[data-x]')) create();
    });
    $('#f-cname', sh).addEventListener('keydown', (e) => { if (e.key === 'Enter') create(); });
    setTimeout(() => $('#f-cname', sh).focus(), 300);
  }

  function openRenameSheet(cartArg) {
    const cart = cartArg || S.cart;
    const inCart = S.cart && S.cart.id === cart.id;
    const sh = openSheet(`
      <h2>Renombrar carrito</h2>
      <div class="field"><input id="f-rname" type="text" maxlength="40" value="${esc(cart.name)}"></div>`, {
      cta: '<button class="btn primary" data-x="ok">Guardar</button>'
    });
    const done = () => {
      const name = $('#f-rname', sh).value.trim();
      if (name) {
        if (inCart) Ops.setMeta({ name });
        else {
          cart.name = name.slice(0, 40);
          DB.upsertCart(cart);
          if (cart.shared) Cloud.init().then(() => Cloud.setMeta(cart.shared, { name: cart.name })).catch(() => { });
        }
      }
      closeSheet(); renderRoute(true);
    };
    sh.addEventListener('click', (e) => { if (e.target.closest('[data-x]')) done(); });
    $('#f-rname', sh).addEventListener('keydown', (e) => { if (e.key === 'Enter') done(); });
  }

  /* ------- alta / edición de producto ------- */
  const UNIT_LABELS = { u: 'unidad', kg: 'kg', g: 'g', L: 'litro', ml: 'ml', pack: 'pack', doc: 'docena' };

  function openItemSheet(itemId = null, prefillName = '') {
    const it = itemId ? S.cart.items.find((i) => i.id === itemId) : null;
    const isEdit = !!it;
    const data = it || DB.newItem({ name: prefillName });
    if (!isEdit && prefillName) data.category = DB.guessCategory(prefillName);
    const extrasOpen = isEdit && data.estPrice != null;

    const sh = openSheet(`
      <h2>${isEdit ? 'Editar producto' : 'Agregar producto'}</h2>
      <div class="field">
        <label>Producto</label>
        <input id="f-iname" type="text" maxlength="60" placeholder="Ej: Leche entera" value="${esc(data.name)}" enterkeyhint="done">
      </div>
      <div class="fieldrow">
        <div class="field" style="flex:1.3">
          <label>Cantidad</label>
          <div class="stepper">
            <button type="button" data-step="-1" aria-label="Menos">−</button>
            <input id="f-qty" type="text" inputmode="decimal" value="${DB.round2(data.qty)}">
            <button type="button" data-step="1" aria-label="Más">＋</button>
          </div>
        </div>
        <div class="field">
          <label>Unidad</label>
          <select id="f-unit">
            ${DB.UNITS.map((u) => `<option value="${u}" ${data.unit === u ? 'selected' : ''}>${UNIT_LABELS[u] || u}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="field">
        <label>Detalles (opcional: marca, tamaño…)</label>
        <input id="f-notes" type="text" maxlength="120" placeholder="Ej: La Serenísima, sachet x1L" value="${esc(data.notes)}">
      </div>
      <button type="button" class="moretoggle ${extrasOpen ? 'open' : ''}" id="f-more">
        🏷️ Categoría y precio estimado <small>(opcional)</small><span class="chev">▾</span>
      </button>
      <div id="f-extra" class="${extrasOpen ? '' : 'hidden'}">
        <div class="field">
          <label>Precio estimado</label>
          <input id="f-est" type="text" inputmode="decimal" placeholder="Cuánto creés que sale" value="${data.estPrice ?? ''}">
        </div>
        <div class="field">
          <label>Categoría</label>
          <div class="catgrid" id="f-cats">
            ${DB.CATEGORIES.map((c) => `<button type="button" class="${data.category === c.id ? 'on' : ''}" data-cat="${c.id}"><span class="e">${c.e}</span>${esc(c.name.split(' ')[0])}</button>`).join('')}
          </div>
        </div>
      </div>
      ${isEdit ? `
        <div class="btnrow" style="margin:2px 0 4px">
          ${data.status === 'missing'
            ? '<button class="btn" data-x="restore">↩️ Volver a pendiente</button>'
            : '<button class="btn" data-x="missing">🚫 No había</button>'}
          <button class="btn danger" data-x="delete">🗑 Eliminar</button>
        </div>` : ''}`, {
      cta: `
        <button class="btn" data-x="cancel">Cancelar</button>
        <button class="btn primary" data-x="save">${isEdit ? 'Guardar' : 'Agregar al carrito'}</button>`
    });

    let cat = data.category;
    let catTouched = isEdit;
    const qtyInp = $('#f-qty', sh);

    const save = () => {
      const name = $('#f-iname', sh).value.trim();
      if (!name) { toast('✏️ Poné el nombre del producto'); $('#f-iname', sh).focus(); return; }
      const fields = {
        name,
        qty: DB.parseNum(qtyInp.value) || 1,
        unit: $('#f-unit', sh).value,
        category: cat,
        notes: $('#f-notes', sh).value.trim(),
        estPrice: DB.parseNum($('#f-est', sh).value)
      };
      closeSheet();
      if (isEdit) { Ops.updateItem(data.id, fields); toast('✔️ Cambios guardados'); }
      else { Ops.addItem(fields); toast(`✔️ ${esc(name)} agregado al carrito`); }
      renderRoute(true);
    };

    sh.addEventListener('click', (e) => {
      const stepBtn = e.target.closest('[data-step]');
      if (stepBtn) {
        const cur = DB.parseNum(qtyInp.value) || 1;
        qtyInp.value = Math.max(0.25, DB.round2(cur + Number(stepBtn.dataset.step)));
        return;
      }
      if (e.target.closest('#f-more')) {
        $('#f-more', sh).classList.toggle('open');
        $('#f-extra', sh).classList.toggle('hidden');
        return;
      }
      const catBtn = e.target.closest('[data-cat]');
      if (catBtn) {
        cat = catBtn.dataset.cat;
        catTouched = true;
        $$('#f-cats button', sh).forEach((c) => c.classList.toggle('on', c.dataset.cat === cat));
        return;
      }
      const x = e.target.closest('[data-x]');
      if (!x) return;
      const act = x.dataset.x;
      if (act === 'cancel') { closeSheet(); return; }
      if (act === 'delete') { closeSheet(); Ops.removeItem(data.id); return; }
      if (act === 'missing') { closeSheet(); Ops.setStatus(data.id, 'missing'); buzz(); renderRoute(true); return; }
      if (act === 'restore') { closeSheet(); Ops.setStatus(data.id, 'pending'); renderRoute(true); return; }
      if (act === 'save') save();
    });

    // el nombre re-detecta la categoría mientras no la elijan a mano
    $('#f-iname', sh).addEventListener('input', (e) => {
      if (catTouched) return;
      cat = DB.guessCategory(e.target.value);
      $$('#f-cats button', sh).forEach((c) => c.classList.toggle('on', c.dataset.cat === cat));
    });
    $('#f-iname', sh).addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); save(); } });
    if (!isEdit && !prefillName) setTimeout(() => $('#f-iname', sh).focus(), 300);
  }

  /* ------- precio al encontrar / editar precio ------- */
  function openPriceSheet(itemId) {
    const it = S.cart.items.find((i) => i.id === itemId);
    if (!it) return;
    const sh = openSheet(`
      <h2>💲 Precio de ${esc(it.name)}</h2>
      <p class="subtle">${qtyPrefix(it)} ${esc(it.name)}${it.notes ? ' · ' + esc(it.notes) : ''}</p>
      <div class="seg" style="margin-bottom:12px">
        <button class="${(it.priceMode || 'unit') === 'unit' ? 'on' : ''}" data-mode="unit">Precio por ${it.unit === 'u' ? 'unidad' : it.unit}</button>
        <button class="${it.priceMode === 'total' ? 'on' : ''}" data-mode="total">Total del renglón</button>
      </div>
      <div class="field">
        <input id="f-price" type="text" inputmode="decimal" placeholder="0" value="${it.price ?? it.estPrice ?? ''}" autocomplete="off">
      </div>
      <p class="compare" id="price-preview" style="margin-bottom:6px"></p>`, {
      cta: `
        <button class="btn" data-x="skip">Cancelar</button>
        <button class="btn primary" data-x="ok">Guardar</button>`
    });

    let mode = it.priceMode || 'unit';
    const inp = $('#f-price', sh);
    const preview = () => {
      const p = DB.parseNum(inp.value);
      const total = p == null ? null : (mode === 'total' ? p : DB.round2(p * it.qty));
      $('#price-preview', sh).textContent = total != null
        ? `Este renglón: ${DB.money(total)}${mode === 'unit' && it.qty !== 1 ? ` (${DB.num(it.qty)} × ${DB.money(p)})` : ''}`
        : 'Sin precio por ahora: se puede cargar en cualquier momento.';
    };
    const save = () => {
      Ops.updateItem(it.id, { price: DB.parseNum(inp.value), priceMode: mode });
      closeSheet();
      renderRoute(true);
    };
    preview();
    inp.addEventListener('input', preview);
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') save(); });
    sh.addEventListener('click', (e) => {
      const m = e.target.closest('[data-mode]');
      if (m) {
        mode = m.dataset.mode;
        $$('.seg button', sh).forEach((b) => b.classList.toggle('on', b.dataset.mode === mode));
        preview();
        return;
      }
      const x = e.target.closest('[data-x]');
      if (!x) return;
      if (x.dataset.x === 'ok') save();
      else closeSheet();
    });
    setTimeout(() => { inp.focus(); inp.select(); }, 300);
  }

  /* ------- descuento ------- */
  function openDiscountSheet() {
    const d = S.cart.discount || { type: 'percent', value: '' };
    const t = DB.totals(S.cart);
    const sh = openSheet(`
      <h2>🏷️ Descuento</h2>
      <p class="subtle">Promos, cupones, descuento del banco… se resta del subtotal (${DB.money(t.subtotal)}).</p>
      <div class="seg" style="margin-bottom:12px">
        <button class="${d.type === 'percent' ? 'on' : ''}" data-mode="percent">Porcentaje %</button>
        <button class="${d.type === 'amount' ? 'on' : ''}" data-mode="amount">Monto fijo $</button>
      </div>
      <div class="field">
        <input id="f-disc" type="text" inputmode="decimal" placeholder="0" value="${d.value || ''}">
      </div>
      <p class="compare" id="disc-preview" style="margin-bottom:6px"></p>`, {
      cta: `
        ${S.cart.discount ? '<button class="btn danger" data-x="clear">Quitar</button>' : '<button class="btn" data-x="cancel">Cancelar</button>'}
        <button class="btn primary" data-x="ok">Aplicar</button>`
    });
    let mode = d.type;
    const inp = $('#f-disc', sh);
    const preview = () => {
      const v = DB.parseNum(inp.value);
      if (v == null || v <= 0) { $('#disc-preview', sh).textContent = ''; return; }
      const amount = mode === 'percent' ? DB.round2(t.subtotal * Math.min(v, 100) / 100) : Math.min(v, t.subtotal);
      $('#disc-preview', sh).textContent = `− ${DB.money(amount)} → nuevo total: ${DB.money(DB.round2(Math.max(0, t.subtotal - amount)))}`;
    };
    preview();
    inp.addEventListener('input', preview);
    sh.addEventListener('click', (e) => {
      const m = e.target.closest('[data-mode]');
      if (m) {
        mode = m.dataset.mode;
        $$('.seg button', sh).forEach((b) => b.classList.toggle('on', b.dataset.mode === mode));
        preview(); return;
      }
      const x = e.target.closest('[data-x]');
      if (!x) return;
      if (x.dataset.x === 'ok') {
        const v = DB.parseNum(inp.value);
        Ops.setMeta({ discount: v && v > 0 ? { type: mode, value: v } : null });
      } else if (x.dataset.x === 'clear') {
        Ops.setMeta({ discount: null });
      }
      closeSheet(); renderRoute(true);
    });
    setTimeout(() => inp.focus(), 300);
  }

  /* ------- menú del carrito ------- */
  function openCartMenu(cartId) {
    const cart = DB.getCart(cartId) || S.cart;
    if (!cart) return;
    const inCart = S.cart && S.cart.id === cart.id;
    const isOwner = !cart.shared || !Cloud.ready || !cart.createdBy || cart.createdBy === Cloud.uid;
    const sh = openSheet(`
      <h2>${esc(cart.name)}</h2>
      <div class="menu">
        ${!inCart ? `<button data-m="open"><span class="e">🛒</span>Abrir</button>` : ''}
        <button data-m="rename"><span class="e">✏️</span>Renombrar</button>
        <button data-m="share"><span class="e">📤</span>Compartir<small>por link o en vivo</small></button>
        <button data-m="dup"><span class="e">📋</span>Duplicar<small>misma lista, todo pendiente otra vez</small></button>
        ${cart.completedAt
          ? '<button data-m="reopen"><span class="e">↩️</span>Reabrir compra</button>'
          : '<button data-m="finish"><span class="e">✅</span>Finalizar compra</button>'}
        ${cart.shared
          ? `<button class="danger" data-m="leave"><span class="e">🚪</span>Salir del carrito<small>dejás de verlo en tu teléfono</small></button>
             ${isOwner ? '<button class="danger" data-m="destroy"><span class="e">🗑</span>Eliminar para todos</button>' : ''}`
          : '<button class="danger" data-m="delete"><span class="e">🗑</span>Eliminar carrito</button>'}
      </div>`);
    sh.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-m]');
      if (!b) return;
      const m = b.dataset.m;
      closeSheet();
      if (m === 'open') { nav(`#/cart/${cart.id}`); return; }
      if (m === 'rename') { openRenameSheet(cart); return; }
      if (m === 'share') { openShareSheet(cart); return; }
      if (m === 'dup') {
        const copy = DB.upsertCart(DB.duplicateCart(cart));
        toast('📋 Carrito duplicado, todo pendiente otra vez');
        nav(`#/cart/${copy.id}`);
        return;
      }
      if (m === 'finish' || m === 'reopen') {
        const val = m === 'finish' ? Date.now() : null;
        if (inCart) Ops.setMeta({ completedAt: val });
        else if (cart.shared) { try { await Cloud.init(); await Cloud.setMeta(cart.shared, { completedAt: val }); } catch { } cart.completedAt = val; DB.upsertCart(cart); }
        else { cart.completedAt = val; DB.upsertCart(cart); }
        if (m === 'finish') toast('🧾 ¡Compra finalizada!');
        if (inCart && m === 'finish') nav('#/'); else renderRoute(true);
        return;
      }
      if (m === 'delete') {
        if (await confirmSheet({ title: '¿Eliminar carrito?', msg: `Se borra «${cart.name}» con todos sus productos. No se puede deshacer.`, okLabel: 'Eliminar' })) {
          DB.deleteCart(cart.id);
          toast('🗑 Carrito eliminado');
          if (inCart) nav('#/'); else renderRoute();
        }
        return;
      }
      if (m === 'leave') {
        if (await confirmSheet({ title: '¿Salir del carrito?', msg: 'Dejás de ver este carrito compartido. Podés volver a entrar con el código.', okLabel: 'Salir' })) {
          stopWatching();
          try { await Cloud.init(); await Cloud.leave(cart.shared, Cloud.uid); } catch { }
          DB.deleteCart(cart.id);
          if (inCart) nav('#/'); else renderRoute();
        }
        return;
      }
      if (m === 'destroy') {
        if (await confirmSheet({ title: '¿Eliminar para todos?', msg: 'El carrito compartido se borra para todas las personas que lo usan.', okLabel: 'Eliminar para todos' })) {
          stopWatching();
          try { await Cloud.init(); await Cloud.destroy(cart.shared); } catch { }
          DB.deleteCart(cart.id);
          if (inCart) nav('#/'); else renderRoute();
        }
      }
    });
  }

  /* ------- compartir ------- */
  function openShareSheet(cart) {
    cart = cart || S.cart;
    if (cart.shared) { openInviteSheet(cart); return; }
    const sh = openSheet(`
      <h2>📤 Compartir «${esc(cart.name)}»</h2>
      <div class="menu">
        <button data-m="copy"><span class="e">🔗</span>Enviar una copia
          <small>cada uno tacha y compra por su cuenta</small></button>
        ${Cloud.available
          ? `<button data-m="live"><span class="e">👥</span>Convertir en carrito en vivo
              <small>todos ven lo mismo al instante, ideal para comprar juntos</small></button>`
          : `<button data-m="how"><span class="e">👥</span>Carrito en vivo (no activado)
              <small>requiere activar la nube gratis · tocá para ver cómo</small></button>`}
        <button data-m="text"><span class="e">💬</span>Enviar como texto
          <small>lista simple para WhatsApp</small></button>
      </div>`);
    sh.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-m]');
      if (!b) return;
      const m = b.dataset.m;
      if (m === 'copy') {
        closeSheet();
        const packed = await packCart(cart);
        const url = `${location.origin}${location.pathname}#add=${packed}`;
        shareOrCopy({ title: `Changuito: ${cart.name}`, text: `🛒 Te comparto mi lista «${cart.name}» (${cart.items.length} productos). Abrila acá:`, url });
        return;
      }
      if (m === 'live') {
        closeSheet();
        await convertToLive(cart);
        return;
      }
      if (m === 'how') { closeSheet(); openCloudHowSheet(); return; }
      if (m === 'text') {
        closeSheet();
        const lines = cart.items.filter((i) => i.status !== 'missing')
          .map((i) => `• ${qtyPrefix(i)} ${i.name}${i.notes ? ` (${i.notes})` : ''}`);
        shareOrCopy({ title: `Lista: ${cart.name}`, text: `🛒 *${cart.name}*\n${lines.join('\n')}` });
      }
    });
  }

  async function convertToLive(cart) {
    if (!profile().name) { openNameSheet(); toast('Poné tu nombre primero 😉'); return; }
    toast('⏳ Creando carrito en vivo…');
    try {
      await Cloud.init();
      const code = await Cloud.createShared(cart, myName());
      DB.deleteCart(cart.id);
      saveSharedStub({ ...cart, id: code, shared: code, members: { [Cloud.uid]: myName() }, createdBy: Cloud.uid });
      nav(`#/cart/${code}`);
      setTimeout(() => openInviteSheet(DB.getCart(code)), 350);
    } catch (err) {
      console.error(err);
      toast('⚠️ No se pudo crear. Revisá la configuración de la nube.');
    }
  }

  function openInviteSheet(cart) {
    const url = `${location.origin}${location.pathname}#join=${cart.shared}`;
    const sh = openSheet(`
      <h2>👥 Carrito en vivo</h2>
      <p class="subtle">Pasá este código o mandá la invitación. Todos los que entren ven y editan el mismo carrito al instante.</p>
      <div class="codebox">${esc(cart.shared)}</div>
      <button class="btn primary" data-x="invite" style="margin-bottom:10px">📤 Enviar invitación</button>
      <button class="btn" data-x="copycode">Copiar código</button>`);
    sh.addEventListener('click', async (e) => {
      const x = e.target.closest('[data-x]');
      if (!x) return;
      if (x.dataset.x === 'invite') {
        shareOrCopy({ title: 'Carrito compartido', text: `🛒 Sumate a mi carrito «${cart.name}» en Changuito. Código: ${cart.shared}`, url });
      } else {
        const ok = await copyText(cart.shared);
        toast(ok ? '📋 Código copiado' : cart.shared);
      }
    });
  }

  function openCloudHowSheet() {
    openSheet(`
      <h2>👥 Carritos en vivo</h2>
      <p class="subtle">Para que dos o más personas usen <b>el mismo carrito al mismo tiempo</b> (con avisos de quién agarró cada cosa), la app necesita una “nube” donde guardarlo. Se activa una sola vez, es gratis y tarda ~10 minutos:</p>
      <div class="menu">
        <button disabled style="opacity:1"><span class="e">1️⃣</span>Crear un proyecto gratis en Firebase<small>console.firebase.google.com</small></button>
        <button disabled style="opacity:1"><span class="e">2️⃣</span>Copiar la configuración al archivo <small>firebase-config.js de la app</small></button>
        <button disabled style="opacity:1"><span class="e">3️⃣</span>Publicar de nuevo la app<small>las instrucciones completas están en el README</small></button>
      </div>
      <button class="btn soft" data-act="open-readme" style="margin-top:12px">📖 Ver instrucciones completas</button>
      <p class="subtle" style="margin-top:10px">Mientras tanto podés <b>enviar copias</b> de tus carritos por link: cada uno la usa en su teléfono.</p>`);
  }

  /* ------- unirse con código ------- */
  function openJoinSheet(prefill = '') {
    const sh = openSheet(`
      <h2>👥 Unirme a un carrito</h2>
      <p class="subtle">Ingresá el código de 6 letras/números que te compartieron.</p>
      <div class="field">
        <input id="f-code" type="text" maxlength="6" placeholder="ABC123" autocapitalize="characters" autocomplete="off"
          style="text-transform:uppercase;text-align:center;font-size:24px;letter-spacing:.3em;font-weight:800" value="${esc(prefill)}">
      </div>`, {
      cta: '<button class="btn primary" data-x="join">Entrar al carrito</button>'
    });
    const go = () => joinByCode($('#f-code', sh).value.trim().toUpperCase());
    sh.addEventListener('click', (e) => { if (e.target.closest('[data-x]')) go(); });
    $('#f-code', sh).addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    if (!prefill) setTimeout(() => $('#f-code', sh).focus(), 300);
  }

  async function joinByCode(code) {
    if (!code || code.length < 4) { toast('Ingresá el código completo'); return; }
    if (!Cloud.available) { closeSheet(); openCloudHowSheet(); return; }
    closeSheet();
    if (!profile().name) { openNameSheet(); toast('Poné tu nombre primero 😉'); return; }
    toast('⏳ Buscando carrito…');
    try {
      await Cloud.init();
      const cart = await Cloud.fetchCart(code);
      if (!cart) { toast('❌ No hay ningún carrito con ese código'); return; }
      await Cloud.join(code, Cloud.uid, myName());
      cart.members = { ...(cart.members || {}), [Cloud.uid]: myName() };
      saveSharedStub(cart);
      toast(`✔️ Entraste a «${esc(cart.name)}»`);
      nav(`#/cart/${code}`);
    } catch (err) {
      console.error(err);
      toast('⚠️ No se pudo entrar. Probá de nuevo.');
    }
  }

  /* ------- resumen para compartir ------- */
  function shareSummary() {
    const cart = S.cart, t = DB.totals(cart);
    const found = cart.items.filter((i) => i.status === 'found');
    const missing = cart.items.filter((i) => i.status === 'missing');
    const lines = [
      `🛒 *${cart.name}* — Changuito`,
      `✅ Llevo ${found.length} producto${found.length === 1 ? '' : 's'}:`,
      ...found.map((i) => {
        const lt = DB.lineTotal(i);
        return `• ${qtyPrefix(i)} ${i.name}${lt.amount ? ` — ${DB.money(lt.amount)}` : ''}`;
      }),
      '',
      `Subtotal: ${DB.money(t.subtotal)}`
    ];
    if (t.discountAmount > 0) lines.push(`🏷️ Descuento: − ${DB.money(t.discountAmount)}`);
    lines.push(`💰 *Total: ${DB.money(t.finalTotal)}*`);
    if (missing.length) lines.push('', `🚫 No había: ${missing.map((i) => i.name).join(', ')}`);
    shareOrCopy({ title: `Compra: ${cart.name}`, text: lines.join('\n') });
  }

  /* ================================================================
     IMPORTS DESDE LINKS (#add= / #join=)
     ================================================================ */
  async function handleImportHash() {
    const h = location.hash || '';
    if (h === '#nuevo') {
      // atajo "Nuevo carrito" del ícono de la app (manifest shortcuts)
      history.replaceState(null, '', location.pathname + location.search + '#/');
      renderRoute();
      openNewCartSheet();
      return true;
    }
    if (h.startsWith('#add=')) {
      const data = h.slice(5);
      history.replaceState(null, '', location.pathname + location.search + '#/');
      renderRoute();
      try {
        const payload = await unpackCart(data);
        const ok = await confirmSheet({
          title: `Te compartieron «${payload.name}»`,
          msg: `Una lista con ${payload.items.length} producto${payload.items.length === 1 ? '' : 's'}. ¿La agregamos a tus carritos?`,
          okLabel: 'Agregar', danger: false
        });
        if (ok) {
          const cart = DB.newCart(payload.name);
          cart.items = payload.items.map((i) => DB.newItem({
            name: i.n, qty: i.q, unit: i.u, category: i.c, notes: i.o, estPrice: i.e
          }));
          DB.upsertCart(cart);
          toast('✔️ Carrito agregado');
          nav(`#/cart/${cart.id}`);
        }
      } catch {
        toast('❌ El link de la lista no es válido');
      }
      return true;
    }
    if (h.startsWith('#join=')) {
      const code = h.slice(6).trim().toUpperCase();
      history.replaceState(null, '', location.pathname + location.search + '#/');
      if (!Cloud.available) { renderRoute(); openCloudHowSheet(); return true; }
      if (DB.getCart(code)) { nav(`#/cart/${code}`); return true; }
      renderRoute();
      openJoinSheet(code);
      return true;
    }
    return false;
  }

  /* ================================================================
     ACCIONES GLOBALES (delegación de clicks)
     ================================================================ */
  const ACTIONS = {
    'profile': () => openNameSheet(),
    'new-cart': () => openNewCartSheet(),
    'open-cart': (d) => nav(`#/cart/${d.id}`),
    'cart-menu': (d) => openCartMenu(d.id),
    'join-code': () => openJoinSheet(),
    'toggle-done': () => { DB.setFlag('showDone', !DB.getFlag('showDone')); renderHome(); },
    'dismiss-notice': (d) => { DB.setFlag(d.flag); renderHome(); },
    'install': async () => {
      const p = S.deferredInstall;
      if (!p) return;
      p.prompt();
      try { await p.userChoice; } catch { }
      S.deferredInstall = null;
      DB.setFlag('installDismissed');
      renderHome();
    },
    'open-readme': () => { window.open(REPO_URL + '#-carritos-compartidos-en-vivo-opcional', '_blank'); },

    'back': () => { nav('#/'); },
    'tab': (d) => { nav(`#/cart/${S.cart.id}/${d.tab}`); },
    'rename-cart': () => openRenameSheet(),
    'share-cart': () => openShareSheet(S.cart),
    'add-go': () => quickAdd(),
    'sugg-new': () => quickAdd(),
    'sugg-details': () => {
      const q = $('#addinput') ? $('#addinput').value.trim() : '';
      openItemSheet(null, q);
      const inp = $('#addinput'); if (inp) inp.value = '';
      const box = $('#suggest'); if (box) { box.classList.add('hidden'); box.innerHTML = ''; }
    },
    'sugg-hist': (d, el) => {
      const box = $('#suggest');
      const m = box && box._matches ? box._matches[Number(d.i)] : null;
      if (!m) return;
      quickAdd({ name: m.name, qty: 1, unit: m.unit || 'u', category: m.category, notes: m.notes, estPrice: m.lastPrice });
    },
    'check': (d) => {
      const it = S.cart.items.find((i) => i.id === d.id);
      if (!it) return;
      if (it.status === 'pending') {
        // sin ventanas: se tacha y aparece el campo de precio en la misma fila
        Ops.setStatus(it.id, 'found');
        buzz(30);
        if (S.tab === 'pendientes') S.stickyFound.add(it.id);
        renderRoute(true);
      } else {
        Ops.setStatus(it.id, 'pending');
        S.stickyFound.delete(it.id);
        renderRoute(true);
      }
    },
    'edit-item': (d) => openItemSheet(d.id),
    'price-item': (d) => openPriceSheet(d.id),
    'mark-missing': (d) => {
      const it = S.cart.items.find((i) => i.id === d.id);
      if (!it) return;
      const ref = { id: S.cart.id, shared: S.cart.shared };
      Ops.setStatus(d.id, 'missing');
      buzz();
      renderRoute(true);
      toast(`🚫 No había ${esc(it.name)}`, { undo: () => patchItemAnywhere(ref, d.id, { status: 'pending', statusBy: null }) });
    },
    'goto-noprice': () => {
      const it = S.cart.items.find((i) => i.status === 'found' && i.price == null && i.estPrice == null);
      if (it) openPriceSheet(it.id);
    },
    'discount': () => openDiscountSheet(),
    'share-summary': () => shareSummary(),
    'finish-cart': async () => {
      if (await confirmSheet({ title: '¿Finalizar la compra?', msg: 'El carrito pasa a “compras anteriores”. Podés reabrirlo o duplicarlo cuando quieras.', okLabel: 'Finalizar', danger: false })) {
        Ops.setMeta({ completedAt: Date.now() });
        toast('🧾 ¡Compra finalizada!');
        nav('#/');
      }
    },
    'reopen-cart': () => { Ops.setMeta({ completedAt: null }); renderRoute(true); },
    'sheet-close': () => closeSheet()
  };

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const act = ACTIONS[el.dataset.act];
    if (act) { e.preventDefault(); act(el.dataset, el, e); }
  });

  // ocultar sugerencias al tocar fuera
  document.addEventListener('pointerdown', (e) => {
    const box = $('#suggest');
    if (box && !box.classList.contains('hidden') && !e.target.closest('.addbar')) {
      box.classList.add('hidden');
    }
  });

  /* ================================================================
     UTILIDADES DE PLATAFORMA
     ================================================================ */
  const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    S.deferredInstall = e;
    if (S.route.view === 'home') renderHome();
  });

  /* ================================================================
     INICIO
     ================================================================ */
  window.addEventListener('hashchange', async () => {
    closeSheet(); // el botón atrás de Android cierra cualquier panel abierto
    // si tocan un link de invitación con la app ya abierta, también hay que procesarlo
    const imported = await handleImportHash();
    if (!imported) renderRoute();
  });

  async function init() {
    const imported = await handleImportHash();
    if (!imported) renderRoute();
    if (!profile().name && !DB.getFlag('askedName')) {
      // no pisar otra hoja ya abierta (p. ej. el atajo "Nuevo carrito" o una invitación)
      setTimeout(() => { if (!$('.sheet', sheetRoot())) openNameSheet(true); }, 600);
    }

    if ('serviceWorker' in navigator && (location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname))) {
      registerSW();
    }
  }

  /* Registro del service worker con actualización automática:
     cuando se detecta una versión nueva, se activa y la página se recarga
     una sola vez, así el usuario ve siempre lo último sin tener que abrir
     y cerrar la app dos veces. */
  function registerSW() {
    let refreshing = false;
    // Solo recargamos si ya había un service worker controlando la página
    // (es una ACTUALIZACIÓN). En la primera visita no se recarga.
    if (navigator.serviceWorker.controller) {
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (refreshing) return;
        refreshing = true;
        location.reload();
      });
    }
    navigator.serviceWorker.register('sw.js').then((reg) => {
      // buscar actualizaciones cada vez que la app vuelve al frente
      const check = () => reg.update().catch(() => { });
      document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
      const promote = (worker) => {
        if (!worker) return;
        worker.addEventListener('statechange', () => {
          // hay una versión nueva lista y ya había una controlando: activarla
          if (worker.state === 'installed' && navigator.serviceWorker.controller) {
            worker.postMessage('skipWaiting');
          }
        });
      };
      if (reg.waiting && navigator.serviceWorker.controller) reg.waiting.postMessage('skipWaiting');
      reg.addEventListener('updatefound', () => promote(reg.installing));
    }).catch(() => { });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
