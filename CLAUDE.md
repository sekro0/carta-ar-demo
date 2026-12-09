# Carta 3D/AR white-label — reglas críticas

Spec completa: `Plan-completo.md`. Ejecutar una fase por vez; frenar en su Gate y esperar OK.

## Gate obligatorio (cada fase)
- `npx tsc --noEmit` y `npm run build` con 0 errores antes de reportar.
- Prohibido `any` y `@ts-ignore`. Tipos de DB en `src/types/database.ts` (generados con `npx supabase gen types typescript --linked`).

## 3D / AR
- `@google/model-viewer` SOLO vía `import('@google/model-viewer')` dentro de `useEffect` en un componente `'use client'`. Nunca import a nivel de módulo ni en Server Components.
- Un único contexto WebGL activo: cero visores en tarjetas de lista. `<model-viewer>` vive solo en `DishARModal` y se desmonta al cerrar.
- Escala 1:1: `ar-scale="fixed"` + `ios-src="...#allowsContentScaling=0"`.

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
