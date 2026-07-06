/* ============================================================
   Changuito · capa de nube OPCIONAL (Firebase / Firestore)
   Solo se activa si firebase-config.js tiene una configuración.
   Permite carritos compartidos EN VIVO entre varias personas.
   ============================================================ */
const Cloud = (() => {
  // El SDK de Firebase viene incluido en la app (vendor/firebase), así no
  // dependemos de ningún CDN externo y funciona igual sin conexión.
  const CDN = new URL('vendor/firebase', document.baseURI).href;
  const available = !!(window.FIREBASE_CONFIG && window.FIREBASE_CONFIG.apiKey);

  let ready = false, initPromise = null;
  let fs = null, F = null, uid = null;

  async function init() {
    if (!available) return false;
    if (ready) return true;
    if (initPromise) return initPromise;
    initPromise = (async () => {
      const [appM, authM, fsM] = await Promise.all([
        import(`${CDN}/firebase-app.js`),
        import(`${CDN}/firebase-auth.js`),
        import(`${CDN}/firebase-firestore.js`)
      ]);
      F = fsM;
      const app = appM.initializeApp(window.FIREBASE_CONFIG);
      // caché local para que el carrito compartido funcione sin señal en el súper
      try {
        fs = fsM.initializeFirestore(app, { localCache: fsM.persistentLocalCache() });
      } catch {
        fs = fsM.getFirestore(app);
      }
      const auth = authM.getAuth(app);
      await authM.signInAnonymously(auth);
      uid = auth.currentUser && auth.currentUser.uid;
      ready = true;
      return true;
    })().catch((err) => {
      initPromise = null;
      console.error('Cloud init', err);
      throw err;
    });
    return initPromise;
  }

  const cartRef = (code) => F.doc(fs, 'carts', code);

  function genCode() {
    const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sin 0/O ni 1/I
    let c = '';
    for (let i = 0; i < 6; i++) c += abc[Math.floor(Math.random() * abc.length)];
    return c;
  }

  /* Convierte un carrito local al documento de Firestore */
  function docFromCart(cart, myName) {
    const items = {};
    for (const it of cart.items) items[it.id] = { ...it };
    return {
      name: cart.name,
      createdAt: cart.createdAt || Date.now(),
      updatedAt: Date.now(),
      createdBy: uid,
      members: { [uid]: myName || 'Alguien' },
      presence: { [uid]: Date.now() },
      chat: [],
      items,
      discount: cart.discount || null,
      completedAt: cart.completedAt || null
    };
  }

  /* Convierte el documento de Firestore a la forma de carrito que usa la app */
  function cartFromDoc(code, data) {
    const items = Object.values(data.items || {});
    items.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    return {
      id: code,
      shared: code,
      name: data.name || 'Carrito compartido',
      createdAt: data.createdAt || Date.now(),
      updatedAt: data.updatedAt || Date.now(),
      items,
      discount: data.discount || null,
      completedAt: data.completedAt || null,
      members: data.members || {},
      presence: data.presence || {},
      chat: Array.isArray(data.chat) ? data.chat : [],
      createdBy: data.createdBy || null
    };
  }

  async function createShared(cart, myName) {
    await init();
    let code = genCode();
    // reintenta si (muy improbable) el código ya existe
    for (let i = 0; i < 3; i++) {
      const snap = await F.getDoc(cartRef(code));
      if (!snap.exists()) break;
      code = genCode();
    }
    await F.setDoc(cartRef(code), docFromCart(cart, myName));
    return code;
  }

  async function fetchCart(code) {
    await init();
    const snap = await F.getDoc(cartRef(code));
    return snap.exists() ? cartFromDoc(code, snap.data()) : null;
  }

  function watch(code, onData, onError) {
    return F.onSnapshot(
      cartRef(code),
      (snap) => onData(snap.exists() ? cartFromDoc(code, snap.data()) : null),
      (err) => { console.error('watch', err); onError && onError(err); }
    );
  }

  const stamp = () => ({ updatedAt: Date.now() });

  async function join(code, myUid, name) {
    await F.updateDoc(cartRef(code), {
      [`members.${myUid}`]: name || 'Alguien',
      [`presence.${myUid}`]: Date.now(),
      ...stamp()
    });
  }

  /* Presencia: cada quien actualiza su "última vez visto" cada tantos segundos.
     No toca updatedAt para no re-dibujar el carrito por un simple latido. */
  async function heartbeat(code, myUid) {
    await F.updateDoc(cartRef(code), { [`presence.${myUid}`]: Date.now() });
  }

  async function clearPresence(code, myUid) {
    await F.updateDoc(cartRef(code), { [`presence.${myUid}`]: F.deleteField() });
  }

  /* Chat del carrito: los mensajes viven en el documento y quedan hasta que
     el carrito se elimine. No toca updatedAt (un mensaje no cambia la lista). */
  async function sendMessage(code, msg) {
    await F.updateDoc(cartRef(code), { chat: F.arrayUnion(msg) });
  }

  async function setItem(code, item) {
    await F.updateDoc(cartRef(code), { [`items.${item.id}`]: { ...item }, ...stamp() });
  }

  async function patchItem(code, itemId, fields) {
    const patch = { ...stamp() };
    for (const [k, v] of Object.entries(fields)) patch[`items.${itemId}.${k}`] = v;
    await F.updateDoc(cartRef(code), patch);
  }

  async function removeItem(code, itemId) {
    await F.updateDoc(cartRef(code), { [`items.${itemId}`]: F.deleteField(), ...stamp() });
  }

  async function setMeta(code, fields) {
    await F.updateDoc(cartRef(code), { ...fields, ...stamp() });
  }

  async function leave(code, myUid) {
    await F.updateDoc(cartRef(code), {
      [`members.${myUid}`]: F.deleteField(),
      [`presence.${myUid}`]: F.deleteField(),
      ...stamp()
    });
  }

  async function destroy(code) {
    await F.deleteDoc(cartRef(code));
  }

  return {
    available, init, genCode,
    createShared, fetchCart, watch, join,
    heartbeat, clearPresence, sendMessage,
    setItem, patchItem, removeItem, setMeta, leave, destroy,
    get uid() { return uid; },
    get ready() { return ready; }
  };
})();
