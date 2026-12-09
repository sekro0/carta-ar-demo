# PLAN MAESTRO: Sistema White-Label de Carta 3D/AR 1:1, Pedidos en Mesa y Gestión de Salón

> **Propósito:** Construir un sistema gastronómico **100% funcional y sin marca (white-label)** pensado para demostraciones presenciales en restaurantes y bares. El dueño del local debe poder escanear un QR con su propio celular, proyectar un plato en tamaño real (escala 1:1) sobre su mesa, enviar un pedido, llamar al mozo y ver todo impactar en tiempo real en la pantalla de Salón (`/staff`) y Cocina (`/kds`).

---

## 1. Principios Rectores del Proyecto

1. **Cero marca fija (White-Label nativo):** No hardcodear nombres ficticios, logos inventados ni textos de agencia. Toda la identidad visible (nombre del local, subtítulo, moneda y color de acento opcional) se lee desde la tabla `venue_settings` en Supabase y puede editarse en vivo desde `/admin` en 5 segundos frente a un cliente.
2. **Cero descargas para el comensal:** Todo corre directo en Safari (iOS) y Chrome (Android) al escanear el QR de la mesa.
3. **100% operativo, cero pantallas de mentira:** No usar datos mockeados en frontend ni flujos simulados con `setTimeout`. Toda interacción persiste en Supabase PostgreSQL y sincroniza vía Supabase Realtime.
4. **Rendimiento en redes móviles reales:** El scroll del menú nunca descarga archivos 3D. Solo carga texto y fotos 2D optimizadas. El modelo 3D/AR se monta bajo demanda al abrir el visor de un plato específico.
5. **Escala 1:1 estricta en AR:** El comensal debe ver las proporciones físicas reales del plato sobre la mesa, sin poder pellizcar para agrandarlo o achicarlo.

---

## 2. Stack Tecnológico Obligatorio

| Capa | Tecnología | Uso específico |
| :--- | :--- | :--- |
| **Framework** | Next.js (App Router) + TypeScript (`strict: true`) | Un solo repositorio full-stack (cliente, salón, cocina, admin y Route Handlers). |
| **Estilos y UI** | Tailwind CSS + shadcn/ui + Lucide Icons | Primitivas accesibles (Drawers/Sheets, Dialogs, Tabs) con styling 100% customizado. |
| **3D y WebAR** | `@google/model-viewer` | Visor 3D interactivo + WebXR/Scene Viewer (Android) + AR Quick Look (iOS). |
| **Backend & Realtime** | Supabase (PostgreSQL + Realtime + Storage + Auth) | Base de datos, sincronización en vivo de mesas/pedidos/llamados, storage de `.glb`/`.usdz` y auth del personal. |
| **Validación y Estado** | Zod + Zustand | Validación estricta en endpoints + estado local liviano de UI. |
| **Utilidades** | `qrcode.react` + Web Audio API | Generación de QRs imprimibles/escaneables y alertas sonoras en `/staff`. |
| **Verificación** | Playwright + `tsc --noEmit` + `next build` | Tests E2E automatizados en viewport mobile y desktop antes de cerrar cada fase. |

---

## 3. Dirección de Diseño Original (Anti-AI Slop)

> **Instrucción para Claude Code:** Aprovechá tus skills de diseño/frontend instaladas para lograr una interfaz con criterio de estudio de diseño real, evitando de raíz cualquier patrón genérico de templates generados por IA.

### 3.1 Estética Dual (Dos mundos bien diferenciados)

El sistema separa intencionalmente la experiencia sensorial del comensal de la herramienta operativa de velocidad del personal:

1. **Vista Comensal (`/m/[tableCode]`): Editorial Gastronómico Táctil**
   - Inspirada en cartas impresas de alta gastronomía trasladadas a mobile con precisión suiza.
   - Superficies cálidas tipo papel algodón (`#F6F4EF`), tarjetas sutiles o divisiones por líneas finas de `1px` (`#E2DDD4`), tinta carbón profunda (`#171614`), texto secundario piedra (`#645E56`).
   - Color de acento configurable vía CSS variable `--venue-accent` (default sobrio: terracota/bronce quemado `#9E472A` o verde oliva oscuro `#2F4A3C`).
   - Fotografía limpia con proporciones consistentes (`4:3` o `1:1`), tipografía protagonista y mucho aire negativo.
   - Navegación al alcance del pulgar: barra inferior fija minimalista con acceso rápido a **Llamar al mozo** y **Ver pedido de la mesa**.

2. **Consola Operativa (`/staff`, `/kds`, `/admin`) y Hub Demo (`/`): Precisión Industrial de Alto Contraste**
   - Diseñada para leerse a dos metros de distancia en una cocina o barra con poca luz, sin distracciones.
   - Fondo grafito mate (`#111214`), superficies elevadas (`#181A1E`), bordes nítidos (`#272A30`), texto hueso (`#F3F2EE`).
   - Semáforo operativo claro y funcional (sin neones):
     - Normal / Activo: `#2E8B57` (esmeralda sobrio)
     - Demora media (2–4 min): `#D98A1F` (ámbar legible)
     - Urgente (+4 min): `#C93B3B` (carmín directo)
   - Botones táctiles de mínimo `48px` de altura en `/staff` y `/kds`.

### 3.2 Tipografía (Google Fonts vía `next/font`)
- **Display / Nombres de platos y secciones (Comensal):** `Instrument Serif` o `Newsreader` (títulos editoriales con carácter, nunca pesados ni infantiles).
- **UI / Cuerpo / Controles:** `Plus Jakarta Sans` o `DM Sans` (limpia, excelente legibilidad en pantallas chicas).
- **Datos / Precios / Números de mesa / Timers:** `IBM Plex Mono` o `JetBrains Mono` aplicando siempre `font-variant-numeric: tabular-nums` para que los precios y cronómetros nunca vibren al cambiar.

### 3.3 Prohibiciones Estrictas (Anti-AI Slop Checklist)
Claude Code tiene **prohibido** usar cualquiera de estos patrones:
- ❌ Gradientes violetas/azules/neón, efectos glow, glassmorphism innecesario o fondos con blur de colores.
- ❌ Fuentes cliché por defecto (`Inter` sin criterio, `Space Grotesk` para gastronomía).
- ❌ Tarjetas genéricas llenas de `shadow-lg`, bordes súper redondeados (`rounded-3xl`) apilados sin jerarquía.
- ❌ Emojis en botones de UI, encabezados, badges de estado o alertas (usar íconos de `lucide-react` con trazo fino `strokeWidth={1.5}`).
- ❌ Textos de relleno tipo SaaS ("Revoluciona tu experiencia", "Potenciado por IA", "Bienvenido a nuestro sistema").
- ❌ Animaciones lentas o rebotes exagerados. Toda transición debe ser seca, táctil y rápida (`150ms–220ms`, `cubic-bezier(0.2, 0, 0, 1)`).

---

## 4. Arquitectura de Rutas y Experiencia de Demo Presencial

```text
/                       -> Hub neutral de demostración presencial (Launchpad)
/m/[tableCode]          -> Carta mobile-first del comensal + Visor 3D/AR 1:1 + Carrito + Llamado
/staff                  -> Panel de Salón para mozos/barra (Mesas, Sesiones, Llamados con SLA y sonido)
/kds                    -> Kitchen Display System (Comandas en vivo para cocina/barra)
/admin                  -> Gestión de carta, uploader .glb/.usdz, QRs imprimibles y configuración white-label
/login                  -> Acceso de personal (con acceso rápido habilitable por env var en modo demo)
```

### 4.1 Diseño del Hub Presencial (`/`)
Pensado para abrir en la notebook o tablet frente al dueño de un restaurante:
- Muestra un diseño limpio, neutral y profesional sin marcas.
- **Tarjeta central de acceso inmediato:** QR grande en pantalla apuntando a la **Mesa 01 (ya abierta por defecto en el seed)** para que el dueño apunte su celular y entre en 2 segundos sin pasos intermedios.
- **Accesos directos a las 4 vistas del sistema:** Vista Comensal (preview mobile), Panel de Salón (`/staff`), Pantalla de Cocina (`/kds`) y Panel Admin (`/admin`).
- Indicador en vivo de mesas activas y pedidos pendientes para demostrar el sincronismo antes siquiera de cambiar de pestaña.

### 4.2 Modo Personalización en Vivo y Reset (`/admin`)
- En `/admin` incluir una pestaña **Identidad & Demo**:
  - Editar **Nombre del local**, **Subtítulo**, **Color de acento** y **Moneda/Formato** -> impacta inmediatamente en `/m/[tableCode]` al recargar o vía Realtime. Ideal para poner el nombre del restaurante frente al dueño durante la reunión.
  - Botón **"Reiniciar escenario de demo"** (protegido con modal de confirmación): limpia pedidos/llamados viejos y restaura el estado limpio con Mesa 01 abierta lista para la próxima reunión.

---

## 5. Modelo de Datos (Supabase PostgreSQL)

Crear migraciones limpias en `supabase/migrations/` y generar tipos estrictos en `src/types/database.ts`.

### Tablas núcleo
1. **`venue_settings`** (singleton extensible a multi-tenant con `id`)
   - `id` (uuid PK), `venue_name` (text, default `'Carta Digital'`), `venue_subtitle` (text, default `'Salón Principal'`), `accent_color` (text, default `'#9E472A'`), `currency_symbol` (text, default `'$'`), `require_table_pin` (boolean, default `false`), `updated_at` (timestamptz).
2. **`tables`**
   - `id` (uuid PK), `code` (text unique, ej: `'M01'`), `label` (text, ej: `'Mesa 01'`), `zone` (text, ej: `'Salón'`, `'Terraza'`, `'Barra'`), `seats` (int), `active_session_id` (uuid nullable FK -> `table_sessions.id`), `sort_order` (int).
3. **`table_sessions`**
   - `id` (uuid PK), `table_id` (uuid FK), `session_token` (text unique, token criptográfico), `pin_code` (text, 4 dígitos), `status` (`'open' | 'closed'`), `opened_at` (timestamptz), `closed_at` (timestamptz nullable).
4. **`categories`**
   - `id` (uuid PK), `name` (text), `sort_order` (int), `is_active` (boolean).
5. **`menu_items`**
   - `id` (uuid PK), `category_id` (uuid FK), `name` (text), `description` (text), `price_cents` (int), `image_url` (text), `model_glb_url` (text nullable), `model_usdz_url` (text nullable), `dimensions_cm` (jsonb nullable, ej: `{"width": 26, "height": 8, "depth": 26}`), `dietary_tags` (text[], ej: `['Sin TACC', 'Vegetariano']`), `prep_time_min` (int), `is_available` (boolean, default `true`), `sort_order` (int).
6. **`cart_items`**
   - `id` (uuid PK), `session_id` (uuid FK on delete cascade), `menu_item_id` (uuid FK), `quantity` (int check > 0), `notes` (text nullable), `added_by` (text, ej: `'Comensal A'`), `created_at` (timestamptz).
7. **`orders`**
   - `id` (uuid PK), `order_number` (serial), `session_id` (uuid FK), `table_id` (uuid FK), `status` (`'pending' | 'preparing' | 'ready' | 'delivered' | 'cancelled'`), `total_cents` (int), `notes` (text nullable), `created_at` (timestamptz), `updated_at` (timestamptz).
8. **`order_items`**
   - `id` (uuid PK), `order_id` (uuid FK on delete cascade), `menu_item_id` (uuid FK), `item_name_snapshot` (text), `unit_price_cents` (int), `quantity` (int), `notes` (text nullable).
9. **`service_calls`**
   - `id` (uuid PK), `session_id` (uuid FK), `table_id` (uuid FK), `call_type` (`'waiter' | 'bill_cash' | 'bill_card' | 'bill_qr' | 'cutlery' | 'water_ice'`), `status` (`'pending' | 'acknowledged' | 'resolved'`), `created_at` (timestamptz), `acknowledged_at` (timestamptz nullable), `resolved_at` (timestamptz nullable).
10. **`staff_profiles`**
    - `id` (uuid PK FK -> `auth.users`), `display_name` (text), `role` (`'admin' | 'waiter' | 'kitchen'`).

### Supabase Realtime & Storage
- Habilitar publicación `supabase_realtime` en: `tables`, `table_sessions`, `menu_items`, `cart_items`, `orders`, `order_items`, `service_calls`, `venue_settings`.
- Crear buckets públicos de lectura en Supabase Storage:
  - `dish-images` (solo `image/webp`, `image/jpeg`, `image/png`, máx 3 MB).
  - `dish-models` (solo `.glb` `model/gltf-binary` y `.usdz` `model/vnd.usdz+zip`, máx 10 MB con alerta UI a partir de 6 MB).

### Seguridad (RLS + Route Handlers)
- Los comensales **no escriben directamente a Supabase desde el navegador**. Todas las escrituras del comensal (`/api/table/[code]/join`, `/api/session/cart`, `/api/session/order`, `/api/session/call`) pasan por Route Handlers de Next.js que validan:
  1. Payload con Zod.
  2. Cookie `HttpOnly` con `session_token` coincidente con una `table_session` en estado `open`.
  3. Que el plato exista y tenga `is_available = true`.
- El cliente solo puede leer datos públicos (`venue_settings`, `categories`, `menu_items`) y suscribirse al estado de su `session_id` activo.
- `/staff`, `/kds` y `/admin` operan con usuario autenticado de Supabase Auth + verificación de rol. Si `NEXT_PUBLIC_DEMO_MODE=true`, `/login` muestra botones de acceso en 1 clic por rol (Admin / Mozo / Cocina) usando cuentas reales sembradas en Auth.

---

## 6. Arquitectura Crítica de 3D y WebAR a Escala Real (1:1)

1. **Importación SSR-Safe Obligatoria:**
   - Jamás importar `@google/model-viewer` a nivel de módulo ni en Server Components.
   - Declarar tipos JSX en `src/types/model-viewer.d.ts`.
   - En `DishARModal.tsx` (`'use client'`), cargar el web component dinámicamente dentro de `useEffect(() => { import('@google/model-viewer'); }, [])`.
2. **Un Único Contexto WebGL Activo:**
   - Prohibido renderizar visores 3D en las tarjetas de la lista del menú. iOS Safari crashea la pestaña con más de 4 contextos WebGL simultáneos.
   - El componente `<model-viewer>` se monta únicamente dentro del modal/drawer cuando el comensal pulsa **"Ver en 3D / En tu mesa"**, y se desmonta completamente al cerrarlo.
3. **Bloqueo Real de Escala 1:1:**
   - Configurar `<model-viewer>` con:
     - `ar`
     - `ar-modes="webxr scene-viewer quick-look"`
     - `ar-scale="fixed"`
     - `ar-placement="floor"` (detecta superficies horizontales como mesas y platos)
     - `camera-controls`
     - `touch-action="pan-y"`
     - `shadow-intensity="0.8"`
     - `exposure="1"`
     - `poster={item.image_url}`
     - `src={item.model_glb_url}`
     - `ios-src={`${item.model_usdz_url}#allowsContentScaling=0`}` (solo si existe `model_usdz_url`)
4. **Indicador de Proporciones Reales:**
   - Mostrar dentro del visor 3D una ficha técnica sutil con las dimensiones reales del plato (ej: `26 cm × 8 cm`) para reforzar la percepción de escala antes de pasar a cámara AR.
5. **Fallback Inteligente en Desktop:**
   - En desktop (donde no hay cámara AR), permitir rotar el modelo 3D con mouse y mostrar un botón/popover discreto **"Proyectar en tu mesa"** que despliega el QR de ese plato/mesa para abrirlo al instante en el celular.
6. **Assets 3D iniciales para el seed:**
   - Incluir soporte para servir modelos de muestra desde `/public/models/` o Storage en el seed (descargar o referenciar modelos `.glb` + `.usdz` gastronómicos de prueba ligeros y en escala métrica real, documentando claramente en `README.md` dónde reemplazarlos por los escaneos reales de fotogrametría).

---

## 7. Reglas de Negocio y Flujos Operativos

### 7.1 Sesiones de Mesa Anti-Troll
- Cada mesa tiene un QR permanente (`/m/M01`).
- **Mesa cerrada (`active_session_id === null`):** El comensal puede recorrer toda la carta e incluso ver platos en 3D/AR, pero las acciones de **Agregar al pedido** y **Llamar al mozo** muestran un aviso sobrio: *"Solicitá la apertura de la mesa al personal para pedir desde acá"*.
- **Mesa abierta:** Si `require_table_pin` está activo, pide el PIN de 4 dígitos (visible en `/staff` para el mozo). Al validar, emite cookie `HttpOnly` vinculada a la sesión. Al cerrar la mesa desde `/staff`, la sesión pasa a `closed` y todas las sesiones abiertas en celulares quedan inmediatamente bloqueadas en modo solo lectura.

### 7.2 Carrito Colaborativo en Mesa
- Todos los celulares conectados a la misma `session_id` comparten `cart_items` en tiempo real vía Supabase Realtime.
- Permite elegir un alias opcional liviano (o asignar automático tipo `Comensal 1`, `Comensal 2` en `localStorage`) para ver quién agregó cada ítem y evitar duplicar entradas o bebidas.
- Permite agregar notas por plato (ej: *"punto jugoso"*, *"sin cebolla"*).
- Al confirmar pedido: transacción atómica en servidor que crea `orders` + `order_items` (con snapshot de nombre y precio), vacía `cart_items` de la sesión y notifica en vivo a `/kds` y `/staff`.

### 7.3 Llamado Inteligente al Mozo
- Bottom-sheet rápido con acciones específicas para evitar doble viaje del mozo:
  - **Pedir la cuenta** -> Sub-selección obligatoria: *Efectivo*, *Tarjeta (traer posnet)* o *QR / Transferencia*.
  - **Agua o hielo**
  - **Cubiertos o servilletas**
  - **Hablar con un mozo**
- **Anti-spam en backend:** Si ya hay un llamado `pending` o `acknowledged` del mismo `call_type` en esa mesa, o si se envió uno hace menos de 45 segundos, devolver el llamado existente con su estado actual en lugar de duplicar alertas.
- **Feedback al comensal:** El cliente ve en vivo cuando su llamado pasa de *Enviado* a *En camino* (cuando el mozo toca "Voy" en `/staff`).

### 7.4 Resiliencia en Salón (`/staff`) y Cocina (`/kds`)
- **Alertas sonoras desbloqueadas explícitamente:** Botón en la barra superior **"Sonido: Activado / Silenciado"** (usa Web Audio API con tonos discretos diferenciados: tono suave para nuevo llamado, doble pulso para pedido listo en cocina).
- **Semáforo de SLA en vivo:** Cada llamado y cada comanda muestra cronómetro `MM:SS` en tiempo real (`tabular-nums`) que cambia de color a los `2:00` (ámbar) y `4:00` (rojo).
- **Reconexión a prueba de bloqueo de pantalla:** Tanto `/staff` como `/kds` escuchan `document.addEventListener('visibilitychange', ...)` y `window.addEventListener('online', ...)` para resincronizar el estado completo desde la API si el mozo bloqueó el celular o se cortó el Wi-Fi brevemente.

---

## 8. Datos Iniciales (Seed Gastronómico Neutral)

Sembrar un catálogo realista de **8 mesas** (`M01` a `M08`, zonas Salón/Terraza/Barra, con `M01` abierta por defecto) y **4 categorías** (Entradas, Principales, Postres, Bebidas) con **12 platos** bien redactados, fotos de alta calidad y **al menos 4 platos destacados con visor 3D/AR activo y dimensiones reales** (ej: corte de carne con guarnición, hamburguesa artesanal, entrada tipo burrata/ensalada, postre principal). Cero referencias a marcas reales ni ficticias.

---

## 9. Plan de Ejecución por Fases (Con Gates Obligatorios)

> **Regla de trabajo para Claude Code:** Ejecutar una fase completa por vez. Al terminar cada fase, correr el **Gate de verificación**, corregir cualquier error encontrado y reportar el resultado antes de iniciar la siguiente fase.

### Fase 0: Fundación, Design System y Base de Datos
- Inicializar Next.js App Router + TypeScript strict + Tailwind + shadcn/ui + fuentes editoriales/técnicas + variables CSS de diseño dual (`--venue-accent`, paleta editorial y paleta operativa).
- Crear migración SQL completa (`supabase/migrations/001_initial_schema.sql`), políticas RLS, Realtime y `supabase/seed.sql`.
- Configurar cliente Supabase (server/browser/service-role) y generar `src/types/database.ts`.
- Crear `src/types/model-viewer.d.ts` y estructura de carpetas limpia.
- **Gate Fase 0:** `npx tsc --noEmit` y `npm run build` pasan con 0 errores; migraciones y seed validados.

### Fase 1: Carta Mobile-First (`/m/[tableCode]`) y Visor 3D/AR 1:1
- Construir la vista editorial mobile-first del comensal: encabezado limpio con nombre configurable desde `venue_settings` + badge de mesa/estado, navegación sticky de categorías, búsqueda/filtro rápido y grilla/lista editorial de platos.
- Implementar `DishDetailDrawer.tsx` (foto 2D, descripción, tiempo estimado, tags, selector de cantidad, notas) y `DishARModal.tsx` con carga dinámica de `@google/model-viewer`, bloqueo de escala 1:1 (`ar-scale="fixed"` + `#allowsContentScaling=0`), dimensiones reales y fallback desktop con QR.
- **Gate Fase 1:** Cero errores de hidratación SSR; abrir y cerrar el visor 3D repetidamente monta/desmonta un único contexto WebGL; `tsc` y `build` en verde; Playwright verifica renderizado mobile `390x844`.

### Fase 2: Sesiones Anti-Troll y Carrito Colaborativo en Tiempo Real
- Implementar flujo completo de sesión de mesa (`/api/table/[code]/join`), soporte para mesa abierta/cerrada (modo solo lectura) y validación opcional de PIN de 4 dígitos.
- Implementar endpoints `/api/session/cart` (GET/POST/PATCH/DELETE con Zod) + suscripción Supabase Realtime para carrito compartido en vivo entre múltiples dispositivos en la misma mesa.
- Construir barra inferior táctil y Drawer del carrito colaborativo mostrando ítems agrupados con alias y subtotal en vivo.
- **Gate Fase 2:** Test E2E/Playwright abriendo dos contextos de navegador en `M01`: agregar un plato en el contexto A aparece en menos de 2s en el contexto B; intentar mutar en una mesa cerrada devuelve `403`.

### Fase 3: Comandas, Seguimiento en Vivo y Llamado Inteligente al Mozo
- Implementar `/api/session/order` (transacción atómica carrito -> comanda + vaciado de carrito) y pestaña/drawer **"Mi Mesa / Pedidos"** con estado en vivo (*Enviado -> En cocina -> Listo -> Entregado*).
- Implementar `/api/session/call` con acciones categorizadas (cuenta efectivo/tarjeta/QR, agua/hielo, cubiertos, mozo) y cooldown/deduplicación anti-spam de 45s.
- Construir bottom-sheet de Llamado al Mozo con estado en vivo (*Llamado enviado* -> *Mozo en camino*).
- **Gate Fase 3:** Enviar pedido vacía el carrito y aparece en seguimiento; enviar el mismo llamado dos veces seguidas no duplica registros; `tsc` y `build` en verde.

### Fase 4: Panel de Salón (`/staff`) y Cocina (`/kds`)
- Implementar Auth + roles + `/login` (con acceso rápido 1-clic cuando `NEXT_PUBLIC_DEMO_MODE=true`).
- Construir `/staff` en estética operativa oscura de alto contraste:
  - Columna prioritaria de **Llamados Activos** con cronómetro SLA en vivo, botón **"Voy" (`acknowledged`)** y **"Resuelto" (`resolved`)**.
  - Grilla de **Mesas** por zona con estado (Libre / Ocupada / Llamando / Pedido listo), botón **Abrir Mesa** (muestra PIN si aplica) y **Cerrar Mesa** (con resumen total consumido).
  - Control de sonido Web Audio API y reconexión automática en `visibilitychange`/`online`.
- Construir `/kds` con tarjetas táctiles grandes ordenadas por antigüedad, semáforo de demora y botones de un toque: **Iniciar preparación** -> **Marcar listo para retirar** (dispara alerta en `/staff` y actualiza vista del comensal).
- **Gate Fase 4:** Flujo completo verificado punta a punta: abrir mesa en `/staff` -> pedir y llamar desde `/m/M02` -> confirmar alerta y timer en `/staff` -> pasar pedido por `/kds` hasta *Listo* -> cerrar mesa.

### Fase 5: Panel Admin (`/admin`) y Hub Presencial (`/`)
- Construir `/admin` con 4 pestañas claras:
  1. **Carta y Assets 3D:** CRUD de categorías y platos, switch instantáneo de **Disponible / Agotado** (impacta en vivo en la carta), uploader de foto + `.glb` + `.usdz` con validación de tamaño/MIME, campos de dimensiones reales (`cm`) y vista previa 3D inline al subir.
  2. **Mesas y QRs:** Gestión de mesas + vista de QRs individuales y hoja lista para imprimir (`@media print` limpia con nombre de mesa y código).
  3. **Identidad & Demo (White-Label):** Editor en vivo de nombre del local, subtítulo, color de acento, moneda, toggle de PIN obligatorio y botón **"Reiniciar datos de demo"**.
- Construir el **Hub Presencial (`/`)** con QR grande de acceso rápido a Mesa 01, accesos directos a las 4 vistas y resumen en vivo del sistema.
- **Gate Fase 5:** Cambiar nombre y color desde `/admin` se refleja de inmediato en `/m/M01`; apagar stock de un plato lo oculta/deshabilita al instante en el cliente; `tsc`, `build` y suite Playwright completa pasan en cero errores.

### Fase 6: Pulido Final, PWA y Checklist de Dispositivo Real
- Agregar `manifest.json` e íconos neutros para poder instalar `/staff` como PWA en tablet/celular durante demostraciones.
- Auditoría visual contra la checklist Anti-AI Slop (tipografía, contraste WCAG, cero emojis en UI, espaciado mobile sin overflow horizontal en `360px`–`430px`).
- Documentar en `README.md`: variables de entorno, setup de Supabase, cómo reemplazar/escanear platos reales en `.glb`/`.usdz` (escala en metros en Blender + compresión Draco) y guion de 3 minutos para hacer la demo presencial.
- **Gate Final:** Build de producción limpio, tests E2E en verde y checklist de prueba física en iOS (Safari Quick Look) y Android (Chrome Scene Viewer) verificada.

---

## 10. Reglas Operativas para Claude Code

1. **Nunca saltear verificaciones:** Correr `npx tsc --noEmit` y `npm run build` al finalizar cada fase.
2. **Tipado estricto:** Prohibido usar `any` o `@ts-ignore`. Extender tipos de Supabase cuando falte algo.
3. **Código modular y limpio:** Separar queries/mutaciones en `src/lib/db/`, esquemas Zod en `src/lib/validators/` y componentes UI por dominio (`src/components/menu/`, `src/components/staff/`, `src/components/kds/`, `src/components/admin/`).
4. **Cero secretos en el cliente:** `SUPABASE_SERVICE_ROLE_KEY` solo en archivos server-only (`import 'server-only'`).
5. **Responsive real sin romper nada:** La vista `/m/[tableCode]` se diseña mobile-first (`375px` a `430px` como viewport principal) con contenedor centrado elegante en desktop. `/staff` y `/kds` deben funcionar perfecto tanto en tablet horizontal (`1024px+`) como en celular vertical de mozo.