# 📋 Ficha de App Store (iOS) — textos listos para copiar y pegar

> ⚠️ **Leé primero la sección de iOS en `GUIA-TIENDAS.md`**: publicar en App Store
> requiere la cuenta de Apple Developer (US$99/año) y una Mac con Xcode para
> compilar y firmar. Además existe un riesgo real de rechazo por la regla 4.2
> de Apple (apps que son "sitios web empaquetados"). La alternativa sin costo:
> en iPhone la app ya se instala desde Safari (Compartir → Agregar a inicio).

## Datos principales

| Campo | Valor |
|---|---|
| **Nombre** (máx. 30) | `Changuito – Lista de compras` |
| **Subtítulo** (máx. 30) | `Tu carrito para el súper` |
| **Bundle ID** | `com.tejadafacundo.changuito` |
| **Categoría principal** | Compras |
| **Categoría secundaria** | Productividad |
| **Precio** | Gratis |
| **Clasificación** | 4+ |
| **URL de soporte** | `https://github.com/tejadafacundo23/Carrito` |
| **URL de privacidad** | `https://tejadafacundo23.github.io/Carrito/privacy.html` |

## Palabras clave (máx. 100 caracteres)

```
supermercado,lista,compras,carrito,changuito,mandado,precios,familia,hogar,super
```

## Texto promocional (máx. 170)

```
Armá el changuito en casa, marcá lo que encontrás en el súper y la app suma todo sola. Compartilo en vivo con tu familia. Gratis y sin publicidad.
```

## Descripción

Usar la misma descripción completa de `ficha-play-store.md` (sirve tal cual).

## Privacidad de la app (App Privacy en App Store Connect)

- **Datos vinculados al usuario**: Ninguno.
- **Datos no vinculados al usuario**:
  - *Nombre* (el apodo opcional para carritos compartidos) → Funcionalidad de la app.
  - *Contenido del usuario* (carritos compartidos) → Funcionalidad de la app.
- Sin rastreo (No Tracking). Sin publicidad.

## Notas para el revisor de Apple (Review Notes)

```
Changuito es una app de listas de compras para supermercado, en español.
No requiere cuenta ni login: todas las funciones están disponibles al abrirla.

Para probar la función de carritos compartidos en vivo:
1) Crear un carrito, agregar productos.
2) Tocar el botón de compartir (arriba a la derecha) → "Convertir en carrito
   en vivo" → se genera un código de 6 caracteres.
3) En otro dispositivo, en la pantalla principal tocar "Unirme a un carrito
   compartido" e ingresar ese código. Los cambios se sincronizan al instante.

Los datos se guardan localmente en el dispositivo; los carritos compartidos
usan Firebase (autenticación anónima, sin datos personales).
```
