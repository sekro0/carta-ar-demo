# Carta digital white-label

Sistema para restaurantes con cuatro partes:

- **`/m/[código]`:** carta para el comensal con **Ver en tu plato** (la foto real del plato, en proporción real, sobre su plato en la cámara), selección compartida por mesa y llamado al mozo (o envío de pedidos, según el modo).
- **`/staff`:** panel de salón.
- **`/kds`:** pantalla de cocina.
- **`/admin`:** carta, fotos cenitales, QRs e identidad del local.

El hub `/` sirve para hacer la demo en persona. Está hecho con Next.js 16 (App Router) y Supabase (Postgres, Realtime, Auth y Storage). La especificación completa está en `Plan-completo.md` y las reglas del proyecto en `CLAUDE.md`.

## Modos de operación

Se elige en `/admin` → *Identidad y demo* → **Modo de operación** (`venue_settings.service_mode`) y cambia en vivo en `/m`, `/staff`, `/kds` y `/`.

| | **Salón asistido** (`assisted`, default) | **Pedido directo** (`direct`) |
|---|---|---|
| Para | Restaurantes con mozos que cargan la comanda en su POS | Locales que quieren comandas desde la mesa |
| Comensal | Arma **Mi selección** en grupo (total estimado) y toca **Llamar al mozo para pedir** | Arma el carrito **Mi mesa** y toca **Enviar pedido a cocina**; sigue lo enviado |
| `/staff` | Llamado prioritario **Listos para pedir** con la pre-selección de la mesa (*Ver selección*). *Listos para retirar* se oculta si no hay nada | Llamados + comandas listas para retirar |
| `/kds` | Franja: los pedidos los toma el mozo | Comandas en vivo |
| Servidor | `POST /api/session/order` y la RPC `place_order` responden `403 direct_ordering_disabled` | Comandas atómicas |

**Reiniciar escenario de demo** vuelve siempre a *Salón asistido*.

## Puesta en marcha local

1. Instalá dependencias con `npm install`.
2. Copiá `.env.example` a `.env.local` y completalo (ver [Variables de entorno](#variables-de-entorno)).
3. Aplicá el esquema y los datos de prueba a tu proyecto Supabase:
   ```bash
   npx supabase db push --include-seed --remote "postgresql://postgres.<ref>:<password>@<pooler-host>:5432/postgres"
   npm run seed:staff        # cuentas del personal (idempotente)
   ```
   Las migraciones de `supabase/migrations/` crean las tablas, RLS, Realtime, los buckets de Storage y las funciones atómicas (`place_order`, `open_table`, `reset_demo`…).
4. Levantá la app con `npm run dev` y abrí `http://localhost:3000`.

Para probar en celulares de la misma red, abrí el hub con la IP de la notebook (por ejemplo `http://192.168.0.16:3000`). Los QR se arman con la dirección desde la que abriste la página. La cámara del navegador exige HTTPS fuera de `localhost`: por IP local el visor cae a la referencia de escala. Para una demo sin sorpresas, usá el deploy de Vercel.

## Variables de entorno

| Variable | Dónde | Para qué |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Vercel (todos los entornos) | URL del proyecto Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Vercel (todos los entornos) | Clave pública: solo lectura según RLS |
| `SUPABASE_SERVICE_ROLE_KEY` | Vercel (todos los entornos), **secreta** | Escrituras del comensal en los Route Handlers. Solo se usa en `src/lib/supabase/admin.ts` (`server-only`) |
| `NEXT_PUBLIC_DEMO_MODE` | **Solo el entorno demo** | `true` muestra en `/login` el acceso en un clic por rol |
| `DEMO_STAFF_PASSWORD` | **Solo el entorno demo**, secreta | Contraseña de las cuentas demo. La usan `npm run seed:staff` y el login demo en el servidor |
| `SUPABASE_DB_PASSWORD` | Solo `.env.local` | Para `supabase db push` y la generación de tipos desde tu máquina. No va a Vercel |

**Deploy en Vercel**
- Importá el repo y cargá las variables en *Settings → Environment Variables*.
- Las `NEXT_PUBLIC_*` se fijan al momento del build: si las cambiás, hacé redeploy.
- En un deploy con datos reales de un restaurante, **no** definas `NEXT_PUBLIC_DEMO_MODE` ni `DEMO_STAFF_PASSWORD`. Creá usuarios propios en Supabase Auth con su fila en `staff_profiles`.

## Cuentas demo (solo entorno demo)

| Rol | Email | Pantallas |
|---|---|---|
| admin | admin@carta-demo.test | /staff /kds /admin |
| waiter | mozo@carta-demo.test | /staff |
| kitchen | cocina@carta-demo.test | /kds |

- **Contraseña:** sale de `DEMO_STAFF_PASSWORD`. No está en el repo. Para cambiarla, editá la variable y volvé a correr `npm run seed:staff`.
- **Acceso en un clic:** con `NEXT_PUBLIC_DEMO_MODE=true` abre una sesión real de Supabase, y la contraseña no llega al navegador.

## Instalar `/staff` y `/kds` como app (PWA)

Cada pantalla tiene su propio manifest, con ícono neutro y tema grafito:
- `/manifest.json` → hub
- `/staff.manifest.json` → Salón
- `/kds.manifest.json` → Cocina

Para instalar:
- **Android o tablet con Chrome:** abrí `/staff` o `/kds` → menú ⋮ → *Instalar app*. Abre en pantalla completa.
- **iPad o iPhone con Safari:** abrí la pantalla → *Compartir* → *Agregar a inicio*. iOS la abre sin barra del navegador (iOS no soporta el modo `fullscreen` del manifest).
- **Sonido:** activalo una vez por dispositivo con el botón *Sonido: Activado*. El navegador lo exige por la política de autoplay.

Los íconos se regeneran con `node scripts/generate-icons.mjs`.

## Cargar las fotos "Ver en tu plato"

El comensal toca **Ver en tu plato** y ve la foto real del plato, tomada desde arriba, apoyada sobre su plato en la cámara del celular, con un aro guía del diámetro real. En desktop, o si no da permiso de cámara, ve la foto en proporción exacta junto a un plato estándar de 26 cm y una regla en cm.

Los 6 platos de muestra están en `public/plates/*.webp`: fotos de Unsplash recortadas al borde del plato. La hamburguesa no tiene foto cenital y por eso no ofrece el visor. Para cargar un plato propio:

1. **Foto cenital:**
   - Cámara a 90°, justo encima del centro del plato. Si la tomás en ángulo, el plato sale ovalado.
   - Luz difusa, sin sombras duras ni reflejos.
   - El celular a unos 40–50 cm, sin zoom digital.
2. **Recorte:** encuadre cuadrado y recortado justo al borde del plato. **El borde de la foto se toma como el borde del plato real.** Si exportás un PNG o WebP sin fondo (solo la comida), el lienzo cuadrado igual representa el diámetro del plato.
3. **Peso:** WebP, JPEG o PNG hasta 4 MB; desde 2 MB el panel avisa. Con 900 × 900 px alcanza. El tipo se valida por el contenido del archivo, no por la extensión.
4. **Cargarla:**
   - En `/admin` → *Carta y fotos* → editá el plato.
   - Subí la **Foto cenital**.
   - Completá **Diámetro real del plato (cm)**, medido con una regla de borde a borde, y **Porción / peso** (por ejemplo `350 g · Para 1 persona`).
   - La vista previa del editor muestra el plato a escala junto a la referencia de 26 cm.
   - Si cancelás o reemplazás la foto, los archivos subidos en esa edición se borran de Storage.
   - Alternativa sin panel: copiá el archivo a `public/plates/` y referencialo como `/plates/plato.webp`.

Sin foto cenital, el visor usa la foto de carta. Funciona, pero solo se ve bien si esa foto también es cenital.

## Guion de demo presencial (3 minutos)

**Antes de la reunión (5 min)**
1. En `/admin` → *Identidad y demo*:
   - Poné el nombre del restaurante y su color.
   - Tocá **Reiniciar escenario de demo**: queda solo M01 abierta y vacía.
2. En la tablet: `/staff` instalada como app, logueada como Salón, con el sonido activado.
3. En la notebook:
   - Abrí `/kds` en una pestaña y el hub `/` a pantalla completa.
   - Brillo alto y batería cargada.

**En la mesa**

| Tiempo | Qué mostrás | Qué decís |
|---|---|---|
| 0:00–0:20 | Hub en la notebook con el QR grande | "Escanealo con la cámara, como lo haría un cliente." |
| 0:20–1:00 | En su celular: carta con su nombre → *Bife de chorizo* → **Ver en tu plato** → alinea el aro con su plato | "Esta es la porción real, sobre tu plato. Así se elige sin preguntar." |
| 1:00–1:30 | Agrega el plato a **Mi selección** con una nota ("a punto") → **Llamar al mozo para pedir** | "La mesa decide junta y te llama cuando está lista: cero viajes al vacío." |
| 1:30–2:10 | Tablet: suena **Listos para pedir**, con *Ver selección* → **Voy**. En su celular aparece *Mozo en camino* | "El mozo llega sabiendo qué eligieron. Ámbar a los 2 minutos, rojo a los 4." |
| 2:10–2:40 | Opcional: en `/admin` pasá a **Pedido directo**, enviá un pedido y mostrá `/kds` → **Iniciar preparación** → **Marcar listo** → **Entregado** | "Si el local lo prefiere, el pedido va directo a cocina." |
| 2:40–3:00 | `/admin`: marcá un plato **Agotado** y mostrale que en su carta cambia en vivo. Cerrá: **Cerrar mesa** con el total | "Stock, precios y fotos se cambian sin reimprimir nada." |

Al terminar, **Reiniciar escenario de demo** deja todo listo para la próxima reunión.

## Checklist de prueba física

**iOS (Safari), iPhone con iOS 16 o superior**
- [ ] El QR del hub abre `/m/M01` desde la app Cámara, sin pasos intermedios.
- [ ] La carta no tiene scroll horizontal y la barra inferior respeta el área segura (notch y home indicator).
- [ ] *Ver en tu plato* pide permiso de cámara y abre la cámara trasera a pantalla completa.
- [ ] Con el deslizador, el aro calza con el borde de un plato real de la mesa; la comida queda apoyada encima.
- [ ] Escala: con el aro alineado a un plato de 26 cm, la ficha dice el diámetro real del plato servido.
- [ ] El botón del aro lo oculta y deja solo la comida; *Restablecer tamaño* vuelve al tamaño inicial.
- [ ] Al cerrar el visor, el indicador de cámara de iOS se apaga al instante.
- [ ] Si se niega el permiso, aparece la referencia de escala y *Reintentar cámara*.
- [ ] *Agregar a mi selección* (o *Agregar al pedido* en Pedido directo) desde el visor suma el plato a la mesa.
- [ ] Pedido y llamado llegan a `/staff` y `/kds` en menos de 2 s.

**Android (Chrome)**
- [ ] El QR abre `/m/M01` en Chrome.
- [ ] *Ver en tu plato* abre la cámara trasera, y el aro y la foto se calibran igual que en iOS.
- [ ] Al cerrar el visor se apaga la cámara (desaparece el indicador verde).
- [ ] La PWA de `/staff` se instala y abre en pantalla completa; el sonido de llamado se escucha con la pantalla encendida.

**Desktop**
- [ ] *Ver en tu plato* muestra la foto a proporción real junto al plato de 26 cm, los cubiertos y la regla.
- [ ] *Probar con cámara en tu celular* muestra el QR que abre ese plato en el celular (`?plato=`).

## Verificación automática

```bash
npx tsc --noEmit
npm run build
npm run test:e2e   # Playwright contra la base remota; cada test restaura lo que modifica y la base queda en Salón asistido
```

La suite cubre:
- Carta, sesiones y carrito compartido.
- Modos de operación: Salón asistido (selección, 403 en comandas, *Listos para pedir* con pre-selección en `/staff`) y cambio en vivo a Pedido directo desde `/admin`.
- Pedidos y llamados.
- Flujo salón → cocina → entrega.
- Visor *Ver en tu plato*: cámara con dispositivo falso, calibración del aro, apagado de la cámara al cerrar, referencia de escala sin permiso y en desktop, QR `?plato=`.
- Panel admin (identidad en vivo, stock, foto cenital con validación por magic bytes, QRs y reinicio).
- Hub.
- Auditoría: sin overflow de 360 a 430 px en la carta, tablet y celular en consola, botones táctiles de 48 px o más, sin emojis, tipografía por estética y manifests PWA.

## Riesgos conocidos

- La clave anon puede leer carrito, pedidos y llamados de cualquier mesa **abierta** si se conoce la URL de Supabase: las sesiones se identifican por un id público. Para producción, la mejora es auth anónima de Supabase con RLS por claim de sesión.
- Un usuario de cocina logueado ve 0 llamados en los conteos del hub, porque RLS no le permite leerlos.
