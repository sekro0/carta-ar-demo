# Carta 3D/AR white-label

Sistema para restaurantes con cuatro partes:

- **`/m/[código]`:** carta para el comensal con platos en 3D y AR a escala real 1:1, carrito compartido por mesa, envío de pedidos y llamado al mozo.
- **`/staff`:** panel de salón.
- **`/kds`:** pantalla de cocina.
- **`/admin`:** carta, assets 3D, QRs e identidad del local.

El hub `/` sirve para hacer la demo en persona. Está hecho con Next.js 16 (App Router) y Supabase (Postgres, Realtime, Auth y Storage). La especificación completa está en `Plan-completo.md` y las reglas del proyecto en `CLAUDE.md`.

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

Para probar en celulares de la misma red, abrí el hub con la IP de la notebook (por ejemplo `http://192.168.0.16:3000`). Los QR se arman con la dirección desde la que abriste la página. AR con WebXR exige HTTPS; Scene Viewer y Quick Look funcionan igual. Para una demo sin sorpresas, usá el deploy de Vercel.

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

## Reemplazar los modelos de prueba por platos reales

Los 4 modelos de muestra están en `public/models/*.glb` (CC0 de Poly Haven, escalados a medida real). Para cargar un plato propio:

1. **Escaneo:** hacé fotogrametría del plato real (Polycam, RealityScan o Object Capture en iPhone con LiDAR). Fotografiá el plato servido, con luz difusa y sin reflejos fuertes.
2. **Escala en Blender:**
   - *Scene Properties → Units*: `Metric`, `Unit Scale 1.0`, `Length: Centimeters` (solo para leer cómodo).
   - Medí el plato real con una regla y escalá el modelo hasta que sus *Dimensions* coincidan. Un plato de 28 cm tiene que medir `0.28 m` de ancho.
   - Aplicá la escala con `Ctrl+A → Scale`. El modelo tiene que quedar con escala `1, 1, 1`.
   - Llevá el origen al centro de la base y apoyá el plato en `Z = 0`. La AR lo posa sobre la mesa desde ese punto.
   - Borrá todo lo que no sea el plato (mesa del escaneo, ruido). Un mesh limpio de 30k a 80k triángulos alcanza.
3. **Exportar el GLB:** *File → Export → glTF 2.0*, formato `glTF Binary (.glb)`, `+Y Up` activado, `Apply Modifiers` activado.
4. **Comprimir (Draco + texturas):**
   ```bash
   npx @gltf-transform/cli optimize plato.glb plato-opt.glb --compress draco --texture-compress webp --texture-size 2048
   npx @gltf-transform/cli inspect plato-opt.glb   # revisá que el bounding box siga en metros
   ```
   `<model-viewer>` decodifica Draco y WebP sin configuración extra.
5. **USDZ para iOS (opcional):** Quick Look no soporta Draco. Generalo desde el GLB **sin comprimir** con Reality Converter (macOS) o `usdzconvert`, y verificá la escala en el preview. Si no cargás `.usdz`, iOS arma la vista AR a partir del `.glb`.
6. **Peso:**
   - Objetivo menos de 4 MB por modelo.
   - El panel avisa desde 6 MB y rechaza más de 10 MB.
   - Las fotos van en WebP, JPEG o PNG hasta 3 MB.
7. **Cargarlo:**
   - En `/admin` → *Carta y assets 3D* → editá el plato y subí el `.glb` (y el `.usdz`). Usá *Ver vista previa 3D* para controlarlo.
   - Completá **ancho, alto y profundidad en cm** con las medidas reales: se muestran en el visor como ficha de escala.
   - Si cancelás, los archivos subidos en esa edición se borran de Storage.
   - Alternativa sin panel: copiá el archivo a `public/models/` y referencialo como `/models/plato.glb`.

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
| 0:20–1:00 | En su celular: carta con su nombre → *Bife de chorizo* → **Ver en 3D** → **Ver en tu mesa** | "Este es el tamaño real del plato. Así se elige sin preguntar." |
| 1:00–1:30 | Agrega el plato con una nota ("a punto") → **Enviar pedido a cocina** → **Llamar al mozo** | "El pedido llega directo, sin que nadie lo anote." |
| 1:30–2:10 | Tablet: el llamado suena y el cronómetro corre → **Voy**. En su celular aparece *Mozo en camino* | "El salón ve quién espera y hace cuánto. Ámbar a los 2 minutos, rojo a los 4." |
| 2:10–2:40 | `/kds`: **Iniciar preparación** → **Marcar listo para retirar** → en la tablet, **Entregado**. Su celular sigue cada paso | "Cocina, salón y cliente ven el mismo estado al instante." |
| 2:40–3:00 | `/admin`: marcá un plato **Agotado** y mostrale que en su carta cambia en vivo. Cerrá: **Cerrar mesa** con el total | "Stock, precios y fotos se cambian sin reimprimir nada." |

Al terminar, **Reiniciar escenario de demo** deja todo listo para la próxima reunión.

## Checklist de prueba física

**iOS (Safari + AR Quick Look), iPhone con iOS 16 o superior**
- [ ] El QR del hub abre `/m/M01` desde la app Cámara, sin pasos intermedios.
- [ ] La carta no tiene scroll horizontal y la barra inferior respeta el área segura (notch y home indicator).
- [ ] *Ver en 3D* carga el modelo y se puede rotar con el dedo; el scroll de la página sigue funcionando.
- [ ] *Ver en tu mesa* abre Quick Look y el plato aparece apoyado sobre la mesa.
- [ ] Escala: medí con una regla o un plato real; coincide con las medidas de la ficha (±1 cm).
- [ ] El pellizco **no** cambia el tamaño (`allowsContentScaling=0`).
- [ ] Al volver de Quick Look, Safari conserva la carta y el carrito.
- [ ] Abrir y cerrar 5 modelos seguidos no cuelga la pestaña (un solo contexto WebGL).
- [ ] Pedido y llamado llegan a `/staff` y `/kds` en menos de 2 s.

**Android (Chrome + Scene Viewer), equipo con ARCore y "Servicios de Google Play para RA"**
- [ ] El QR abre `/m/M01` en Chrome.
- [ ] *Ver en tu mesa* abre Scene Viewer (o WebXR en Chrome con HTTPS) y detecta la superficie de la mesa.
- [ ] Escala fija: el plato mide lo mismo que el real y el pellizco no lo agranda (`resizable=false`).
- [ ] Al volver, Chrome conserva la carta y el carrito.
- [ ] La PWA de `/staff` se instala y abre en pantalla completa; el sonido de llamado se escucha con la pantalla encendida.

**Desktop**
- [ ] El visor 3D rota con el mouse.
- [ ] *Proyectar en tu mesa* muestra el QR del plato para abrirlo en el celular.

## Verificación automática

```bash
npx tsc --noEmit
npm run build
npm run test:e2e   # Playwright contra la base remota; cada test restaura lo que modifica
```

La suite cubre:
- Carta, sesiones y carrito compartido.
- Pedidos y llamados.
- Flujo salón → cocina → entrega.
- Panel admin (identidad en vivo, stock, uploader, QRs y reinicio).
- Hub.
- Auditoría: sin overflow de 360 a 430 px en la carta, tablet y celular en consola, botones táctiles de 48 px o más, sin emojis, tipografía por estética y manifests PWA.

## Riesgos conocidos

- La clave anon puede leer carrito, pedidos y llamados de cualquier mesa **abierta** si se conoce la URL de Supabase: las sesiones se identifican por un id público. Para producción, la mejora es auth anónima de Supabase con RLS por claim de sesión.
- Un usuario de cocina logueado ve 0 llamados en los conteos del hub, porque RLS no le permite leerlos.
