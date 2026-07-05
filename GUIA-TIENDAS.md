# 🚀 Guía para publicar Changuito en Play Store y App Store

Esta guía te lleva paso a paso, sin conocimientos técnicos. Todo el material
(textos, capturas, gráficos, política de privacidad) **ya está listo en este
repositorio** — solo hay que seguir los pasos.

---

## ✅ Lo que ya está preparado (no tenés que hacer nada)

- La app cumple todos los requisitos técnicos de las tiendas (PWA instalable,
  funciona offline, ícono maskable, atajos, manifest completo).
- **Política de privacidad** (obligatoria en ambas tiendas):
  `https://tejadafacundo23.github.io/Carrito/privacy.html`
- **Textos de las fichas** listos para copiar y pegar:
  [`store/ficha-play-store.md`](store/ficha-play-store.md) y
  [`store/ficha-app-store.md`](store/ficha-app-store.md)
- **Capturas oficiales** (1080×1920): [`store/screenshots/`](store/screenshots/)
- **Gráfico de funciones** (1024×500): [`store/feature-graphic.png`](store/feature-graphic.png)
- **Ícono** 512×512: [`icons/icon-512.png`](icons/icon-512.png)
- Plantilla de `assetlinks.json`: [`store/assetlinks-EJEMPLO.json`](store/assetlinks-EJEMPLO.json)

## 💰 Lo que solo podés hacer vos (cuentas y costos)

| Tienda | Cuenta necesaria | Costo | Requisito extra |
|---|---|---|---|
| **Google Play** | Play Console (play.google.com/console) | **US$25 una sola vez** | Prueba cerrada con **20 testers durante 14 días** antes de poder publicar (regla de Google para cuentas personales nuevas) |
| **App Store** | Apple Developer (developer.apple.com) | **US$99 por año** | Una **Mac con Xcode** para compilar y subir |

> 💡 **Recomendación**: empezá por **Google Play** (barato, sin Mac, proceso
> claro). Los 20 testers pueden ser tu familia y amigos — justo el público de
> la app. Para iPhone, mientras tanto, la app **ya se instala desde Safari**
> (Compartir → Agregar a inicio) sin pagar nada.

---

# PARTE 1 · Google Play (Android) 🤖

### Paso 1 — Crear la cuenta de desarrollador
1. Entrá a **https://play.google.com/console** con tu cuenta de Google.
2. Elegí cuenta **Personal**, pagá los US$25 y completá la verificación de
   identidad (te puede pedir DNI; tarda 1-2 días en aprobarse).

### Paso 2 — Generar el paquete Android con PWABuilder (5 minutos)
PWABuilder es la herramienta oficial gratuita (de Microsoft) que convierte la
app web en un paquete Android real:

1. Entrá a **https://www.pwabuilder.com**
2. Pegá la dirección de la app: `https://tejadafacundo23.github.io/Carrito/`
   y tocá **Start**.
3. Tocá **Package for Stores → Android → Generate Package** con estas opciones:
   - **Package ID**: `com.tejadafacundo.changuito`  ⚠️ *no se puede cambiar después*
   - **App name**: `Changuito`
   - **Signing key**: dejá **"Create new"** (PWABuilder crea la llave de firma).
4. Se descarga un **ZIP**. Adentro vienen:
   - `Changuito.aab` → es el archivo que se sube a Play
   - `assetlinks.json` → lo vas a usar en el paso 3
   - `signing.keystore` + archivo con contraseñas → **⚠️ GUARDÁ ESTE ZIP PARA
     SIEMPRE** (Drive, email a vos mismo…). Sin esa llave no se pueden firmar
     actualizaciones del paquete.

### Paso 3 — Publicar el `assetlinks.json` (para que la app abra sin barra de navegador)
Este archivo le demuestra a Android que la app y el sitio son tuyos. **Si
falta, la app abre con una barra de navegador arriba y Google la puede
rechazar.** Va en la RAÍZ de tu dominio de GitHub:

1. En GitHub creá un repositorio nuevo, **público**, llamado **exactamente**:
   `tejadafacundo23.github.io`
2. En ese repo: **Add file → Create new file** → nombre del archivo:
   `.well-known/assetlinks.json`  *(el nombre con la carpeta incluida)*
3. Pegá el contenido del `assetlinks.json` que vino en el ZIP de PWABuilder
   y guardá (Commit).
4. Verificá en el navegador que responda:
   `https://tejadafacundo23.github.io/.well-known/assetlinks.json`

> 🔁 **Después del primer upload a Play** (paso 4): en Play Console andá a
> **Prueba y lanzamiento → Configuración → Firma de aplicaciones** y copiá la
> huella **SHA-256** del "Certificado de clave de firma de aplicaciones".
> Agregala como segunda huella en tu `assetlinks.json` (mirá el formato en
> `store/assetlinks-EJEMPLO.json`, acepta varias huellas). Así funciona firmes
> como firmes.

### Paso 4 — Crear la app en Play Console y completar la ficha
1. En Play Console: **Crear app** → Nombre `Changuito: lista de compras`,
   idioma Español (Latinoamérica), App, Gratis.
2. Completá los cuestionarios del panel (las respuestas exactas están en
   [`store/ficha-play-store.md`](store/ficha-play-store.md)):
   - **Política de privacidad**: `https://tejadafacundo23.github.io/Carrito/privacy.html`
   - **Acceso a la app**: todo disponible sin credenciales
   - **Anuncios**: no tiene
   - **Clasificación de contenido**: cuestionario IARC → apto para todos
   - **Público objetivo**: 13+ (no es app infantil)
   - **Seguridad de los datos**: respuestas en la ficha
3. **Ficha de la tienda** (Presencia en Google Play → Ficha principal):
   - Textos: copiá de `store/ficha-play-store.md`
   - Ícono: `icons/icon-512.png`
   - Gráfico de funciones: `store/feature-graphic.png`
   - Capturas: las 5 de `store/screenshots/`

### Paso 5 — Prueba cerrada (los 20 testers)
1. **Prueba → Prueba cerrada → Crear grupo** → subí el `Changuito.aab`.
2. Agregá los emails de al menos **20 personas** (familia/amigos con Android)
   y mandales el link de invitación que te da la consola.
3. Cada uno acepta la invitación e instala la app. Tienen que quedar
   **inscriptos 14 días** (no hace falta que la usen todos los días).
4. Aprovechá estas 2 semanas para detectar cualquier detalle.

### Paso 6 — Lanzamiento
1. Pasados los 14 días, en la consola aparece **"Solicitar acceso a
   producción"** → respondé el cuestionario (contá que la probaron tu familia
   y amigos y qué feedback hubo).
2. Aprobado el acceso: **Producción → Crear versión** → mismo `.aab` → enviar
   a revisión. La revisión suele tardar de horas a pocos días.
3. 🎉 ¡Changuito queda en Play Store para todo el mundo!

### Actualizaciones futuras (lo mejor del sistema)
La app Android muestra tu sitio: **cada cambio que subamos al repositorio
llega solo a todos los usuarios**, sin volver a pasar por Google. Solo hay que
resubir un `.aab` si algún día cambiás el ícono o el nombre.

---

# PARTE 2 · App Store (iPhone) 🍎

**Sé honesto con esto antes de gastar:** Apple cobra **US$99 POR AÑO**, exige
compilar desde una **Mac con Xcode**, y tiene una regla (la 4.2, "funcionalidad
mínima") por la que a veces **rechaza apps que considera "una página web
empaquetada"** — que es técnicamente lo que sería Changuito en iOS. Puede
pasar la revisión (muchas pasan, sobre todo con función colaborativa y modo
offline como las nuestras), pero el riesgo de rechazo existe y los US$99 no se
devuelven.

**La alternativa gratuita que ya funciona hoy**: cualquier iPhone instala
Changuito desde Safari → botón **Compartir** → **Agregar a inicio**. Queda con
ícono, pantalla completa y offline, igual que una app.

### Si igual querés intentarlo:
1. **Cuenta**: inscribite en https://developer.apple.com/programs/ (US$99/año,
   verificación de identidad).
2. **Paquete**: en https://www.pwabuilder.com → misma URL → **Package for
   Stores → iOS** → descargás un proyecto de **Xcode**.
3. **Compilar** (necesitás Mac): abrí el proyecto en Xcode → seleccioná tu
   equipo de firma (Team) → **Product → Archive → Distribute App → App Store
   Connect**. *(Si no tenés Mac: se puede alquilar una en la nube, por ejemplo
   MacinCloud, ~US$30/mes — hacelo en un solo mes.)*
4. **Ficha**: en https://appstoreconnect.apple.com creá la app con el Bundle
   ID `com.tejadafacundo.changuito` y completá todo con
   [`store/ficha-app-store.md`](store/ficha-app-store.md) (incluye las notas
   para el revisor, que explican cómo probar los carritos en vivo).
5. Capturas iPhone: las mismas de `store/screenshots/` sirven (Apple acepta
   1080×1920 para 5.5"; para iPhones grandes podés subirlas también o
   recapturar — si necesitás otros tamaños, pedímelo y los genero).
6. **Enviar a revisión** y cruzar los dedos con la 4.2. Si la rechazan, se
   puede apelar explicando la funcionalidad colaborativa en tiempo real y el
   modo offline.

---

# ✅ Checklist final antes de enviar (para que NO falle nada)

**Google Play**
- [ ] `https://tejadafacundo23.github.io/.well-known/assetlinks.json` responde y tiene TU huella SHA-256
- [ ] Probaste el `.aab` instalado en tu teléfono (desde la prueba cerrada) y **NO se ve la barra del navegador** al abrirla
- [ ] Política de privacidad cargada en la ficha
- [ ] Cuestionarios completados (datos, IARC, anuncios, acceso)
- [ ] Ícono 512 + gráfico 1024×500 + 5 capturas subidas
- [ ] ZIP de PWABuilder (llaves de firma) guardado en lugar seguro
- [ ] 20 testers inscriptos, 14 días cumplidos

**App Store**
- [ ] Cuenta Apple Developer activa
- [ ] Proyecto compilado y subido desde Xcode
- [ ] Ficha completa con notas para el revisor
- [ ] Sabés que existe el riesgo de la regla 4.2

Cualquier paso donde te trabes, volvé a la sesión de Claude y decime en cuál
estás: te destrabo o te genero lo que falte.
