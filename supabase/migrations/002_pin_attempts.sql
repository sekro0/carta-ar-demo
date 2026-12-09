-- Anti fuerza bruta del PIN: tras 10 intentos fallidos la sesión deja de aceptar PIN (el mozo reabre la mesa).
alter table public.table_sessions add column failed_pin_attempts int not null default 0;
