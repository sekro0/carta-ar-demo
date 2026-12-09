# Carta 3D/AR white-label

Carta para comensales con platos en 3D/AR a escala 1:1 (`/m/[tableCode]`), panel de salón (`/staff`) y pantalla de cocina (`/kds`). Next.js 16 + Supabase. La especificación completa está en `Plan-completo.md`.

## Puesta en marcha

1. Copiá `.env.example` a `.env.local` y completá las claves de Supabase, `SUPABASE_DB_PASSWORD` y `DEMO_STAFF_PASSWORD`.
2. Aplicá las migraciones y el seed desde `supabase/` con `npx supabase db push --include-seed`.
3. Creá las cuentas del personal con `npm run seed:staff`. Es idempotente.
4. Levantá la app con `npm run dev`.

## Cuentas demo (solo entorno demo)

| Rol     | Email                    | Pantalla        |
|---------|--------------------------|-----------------|
| admin   | admin@carta-demo.test    | /staff /kds     |
| waiter  | mozo@carta-demo.test     | /staff          |
| kitchen | cocina@carta-demo.test   | /kds            |

- **Contraseña:** sale de `DEMO_STAFF_PASSWORD` en `.env.local`. No está en el repo; cambiala y volvé a correr `npm run seed:staff`.
- **Modo demo:** con `NEXT_PUBLIC_DEMO_MODE=true`, `/login` muestra un acceso de un clic por rol. Abre una sesión real de Supabase y la contraseña nunca llega al navegador.
- **Producción:** desactivá `NEXT_PUBLIC_DEMO_MODE` y no uses estas cuentas.

## Verificación

```bash
npx tsc --noEmit
npm run build
npm run test:e2e   # Playwright contra la base remota; cada test restaura lo que modifica
```
