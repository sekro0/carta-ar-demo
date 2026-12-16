# Carta digital white-label — reglas críticas

Spec completa: `Plan-completo.md`. Ejecutar una fase por vez; frenar en su Gate y esperar OK.

## Gate obligatorio (cada fase)
- `npx tsc --noEmit` y `npm run build` con 0 errores antes de reportar.
- Prohibido `any` y `@ts-ignore`. Tipos de DB en `src/types/database.ts` (generados con `npx supabase gen types typescript --linked`).

## Modos de operación (`venue_settings.service_mode`)
- `assisted` (default): el carrito es "Mi selección" y el comensal llama al mozo (`ready_to_order`). Sin comandas desde la mesa: `place_order` y `POST /api/session/order` devuelven 403 `direct_ordering_disabled`.
- `direct`: carrito "Mi mesa" + "Enviar pedido a cocina" + `/kds`.
- Leer con `serviceModeOf()` (`src/lib/validators/admin.ts`): un valor desconocido cae a `assisted`. `reset_demo` restaura `assisted`. Specs que envían comandas llaman `directModeSuite()`.

## Ver en tu plato
- Visor único: `DishPlatePreviewModal`. Cámara trasera vía `getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })` solo con `(pointer: coarse)`; al cerrar o desmontar, `getTracks().forEach(t => t.stop())` siempre.
- Sin cámara (desktop o permiso negado): `PlateScaleReference`, un SVG en unidades de cm junto a un plato estándar de 26 cm. La proporción sale de `plate_diameter_cm`, nunca de píxeles a ojo.
- Convención de foto: `topdown_image_url` cenital a 90°, cuadrada y recortada al borde del plato (o PNG/WebP sin fondo: el lienzo = diámetro del plato). Sin `plate_diameter_cm`, el plato no ofrece el visor.
- Fotos solo en el bucket `dish-images` (WebP/JPEG/PNG, hasta 4 MB, tipo validado por magic bytes).

## Seguridad
- El comensal NUNCA escribe a Supabase desde el navegador. Toda escritura pasa por Route Handlers: Zod + cookie HttpOnly `session_token` de una `table_session` `open` + `is_available = true`.
- `SUPABASE_SERVICE_ROLE_KEY` solo en `src/lib/supabase/admin.ts` (`import 'server-only'`).
- anon: solo SELECT. `table_sessions` (token/PIN) nunca legible por anon.

## Diseño (Anti-AI Slop)
- Comensal `/m/*` → `.theme-editorial`: papel `#F6F4EF`, líneas `#E2DDD4`, tinta `#171614`, piedra `#645E56`, acento `var(--venue-accent)`.
- Consola `/staff /kds /admin /` → `.theme-console`: `#111214` / `#181A1E` / borde `#272A30` / texto `#F3F2EE`. Semáforo `#2E8B57` / `#D98A1F` (2:00) / `#C93B3B` (4:00).
- Fuentes: Instrument Serif (display), DM Sans (UI), JetBrains Mono + `tabular-nums` (precios, timers, mesas).
- Prohibido: gradientes violeta/neón, glow, glassmorphism, `shadow-lg` genérico, `rounded-3xl`, emojis en UI, copy SaaS de relleno, rebotes.
- Transiciones 150–220ms `cubic-bezier(0.2,0,0,1)`. Lucide con `strokeWidth={1.5}`. Botones táctiles ≥48px en `/staff` y `/kds`.

## Estructura
- Queries/mutaciones en `src/lib/db/`, Zod en `src/lib/validators/`, componentes por dominio en `src/components/{menu,staff,kds,admin}/`.
- Sin datos mock ni `setTimeout` simulando flujos: todo persiste en Supabase + Realtime.
