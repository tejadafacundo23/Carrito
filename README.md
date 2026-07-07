# 🛒 Changuito

**Tu app para armar las compras del súper**, pensada 100% para el celular (Android y iPhone).

Armás tus carritos en casa, y en el súper vas marcando lo que encontrás, cargás los precios y la app te calcula el total — con descuentos incluidos. Podés usarla solo o **compartir carritos con tu familia y amigos**.

---

## ✨ Qué hace

- **Carritos ilimitados**: creá uno nuevo, reabrí uno viejo, duplicalo para repetir la compra o eliminalo.
- **Productos con detalle**: nombre, cantidad, unidad (u, kg, g, L…), marca/aclaraciones y precio estimado.
- **Categorías automáticas** 🥦🥩🥛: la app adivina la categoría (verdulería, lácteos, limpieza…) y agrupa la lista como si recorrieras las góndolas.
- **Autocompletado con memoria**: recuerda lo que compraste otras veces, con su último precio.
- **Buscador y filtros** para listas largas: buscá un producto por nombre, ordená por góndola / A-Z / precio / cantidad, o mostrá una sola categoría.
- **Modo compra**: tocás el círculo cuando encontrás un producto → cargás cuánto costó → la app suma y multiplica todo sola.
- **"No había" 🚫**: los productos que el súper no tenía quedan tachados (y podés volverlos a pendiente).
- **Pestaña Pendientes 🔎**: para listas largas, ves solo lo que te falta encontrar, agrupado por góndola.
- **Pestaña Caja 🧾**: qué llevás, subtotal, **descuentos en % o en $** y el total final. Compara contra lo que habías estimado.
- **Compartir**:
  - 🔗 **Enviar una copia** de la lista por WhatsApp (cada uno la usa por su cuenta, sin configurar nada).
  - 💬 **Enviar como texto** simple.
  - 👥 **Carritos en vivo** (opcional): varias personas en el mismo carrito al mismo tiempo; cuando alguien agarra un producto, a los demás les aparece marcado al instante con un aviso de quién lo agregó.
    - 🟢 **Presencia**: ves quién está en línea en el carrito, con un puntito verde y aviso cuando alguien se une.
    - 💬 **Chat integrado**: mensajería entre quienes comparten el carrito, con un botón flotante redondo que podés arrastrar a la esquina que quieras; los mensajes quedan guardados hasta que se borra el carrito.
- **Pantalla de carga** al abrir la app y al unirse a un carrito compartido (con avisos de error claros si algo falla).
- **Tour de bienvenida** la primera vez, con globos y flechas que explican las funciones en pocos toques.
- **Funciona sin conexión** (es una PWA): una vez instalada, anda aunque en el súper no haya señal.
- **Modo oscuro automático** 🌙 y se instala como una app más en tu teléfono.

---

## 📱 Cómo usarla en el teléfono

La app se publica como página web y se **instala desde el navegador** (no hace falta ninguna tienda de apps):

1. Abrí la dirección de la app en el celu (ver "Cómo publicarla" abajo).
2. **Android (Chrome)**: tocá el aviso **"Instalar"** o Menú ⋮ → *Agregar a pantalla principal*.
3. **iPhone (Safari)**: botón **Compartir** ⬆️ → *Agregar a inicio*.

Queda con su ícono 🛒, pantalla completa y funcionando sin conexión, como cualquier app.

> Compartís la app pasándole el link a quien quieras: cada persona tiene sus propios carritos en su teléfono.

---

## 🚀 Cómo publicarla (una sola vez, gratis)

La app se publica con **GitHub Pages**. Solo hay que activarlo una vez:

1. En este repositorio, andá a **Settings → Pages** (Configuración → Páginas).
2. En **Build and deployment → Source** dejá **"Deploy from a branch"**.
3. En **Branch** elegí la rama principal del repo, carpeta **`/ (root)`**, y tocá **Save**.
4. Esperá 1-2 minutos y la app queda viva en:

```
https://tejadafacundo23.github.io/Carrito/
```

Ese es el link que le pasás a tu familia y amigos 🎉. De ahí en adelante, cada cambio que se suba a esa rama se publica solo.

---

## 👥 Carritos compartidos en vivo (opcional)

> ✅ **En este repositorio ya está activado** (proyecto `carrito-b8c4a`): al compartir un carrito aparece la opción **"Convertir en carrito en vivo"** y en la pantalla principal **"Unirme a un carrito"**. Lo de abajo queda como referencia por si alguien clona la app y quiere su propia nube.

Sin configurar nada ya podés **enviar copias** de tus listas. Si además querés que **dos o más personas usen el mismo carrito a la vez** (ideal para dividirse el súper), activá la nube gratuita de Firebase una sola vez:

1. Entrá a [console.firebase.google.com](https://console.firebase.google.com) con tu cuenta de Google → **Crear proyecto** (el nombre que quieras, sin Analytics).
2. En el proyecto: **Compilación → Authentication → Comenzar → Método de acceso → Anónimo → Habilitar**.
3. **Compilación → Firestore Database → Crear base de datos** → empezar en *modo de producción* → elegí la región más cercana.
4. En la pestaña **Reglas** de Firestore, pegá el contenido del archivo [`firestore.rules`](firestore.rules) de este repo y publicá.
5. En ⚙️ **Configuración del proyecto → Tus apps → ícono Web `</>`** → registrá la app (cualquier apodo) y copiá el objeto `firebaseConfig`.
6. Abrí el archivo [`firebase-config.js`](firebase-config.js) de este repo y reemplazá `window.FIREBASE_CONFIG = null;` por tu configuración. ⚠️ Ojo: la consola de Firebase te muestra un código que empieza con `import { initializeApp }...` — **no copies eso entero**; copiá solo los datos de adentro de `firebaseConfig` y dejalos con este formato:

```js
window.FIREBASE_CONFIG = {
  apiKey: "AIza...",
  authDomain: "tu-proyecto.firebaseapp.com",
  projectId: "tu-proyecto",
  storageBucket: "tu-proyecto.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abc123"
};
```

7. Guardá el cambio en `main` (se vuelve a publicar sola) y listo: aparece la opción **"Convertir en carrito en vivo"** al compartir, y **"Unirme a un carrito"** en la pantalla principal.

Cómo funciona: al compartir un carrito en vivo se genera un **código de 6 letras** (ej: `K7PX2M`). El resto entra con ese código o con el link de invitación. Cuando alguien marca un producto, a los demás les aparece tachado al instante con el aviso *"🛒 Fulano puso Leche en el changuito"*.

> El plan gratuito de Firebase sobra para uso familiar. La configuración `firebaseConfig` es pública por diseño; la seguridad la dan las reglas de `firestore.rules`.

---

## 🏪 Publicar en Play Store / App Store

Todo el material está preparado: seguí **[GUIA-TIENDAS.md](GUIA-TIENDAS.md)** paso a paso.
Los textos de las fichas, capturas oficiales, gráfico de portada y la política de
privacidad están en la carpeta [`store/`](store/) y en [`privacy.html`](privacy.html).

## 🧰 Para desarrollar

Es una PWA de HTML/CSS/JS puro, **sin dependencias ni build**:

```
index.html            → estructura
css/styles.css        → estilos (claro/oscuro)
js/db.js              → datos locales, categorías, totales
js/cloud.js           → capa opcional de Firebase (carritos en vivo)
js/app.js             → pantallas y lógica
sw.js                 → service worker (modo sin conexión)
firebase-config.js    → configuración opcional de la nube
vendor/firebase/      → librería de Firebase incluida (no depende de CDNs)
```

Para probar en la compu:

```bash
python3 -m http.server 8080
# abrir http://localhost:8080 con la vista móvil del navegador
```
