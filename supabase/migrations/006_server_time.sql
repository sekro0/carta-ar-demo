-- Reloj de referencia para cronómetros SLA: los dispositivos del salón pueden tener la hora corrida.
create function public.server_now() returns timestamptz
language sql stable set search_path = '' as $$ select now() $$;
grant execute on function public.server_now() to anon, authenticated;

-- Los timestamps de atención los pone la base, no el reloj del dispositivo del mozo.
create function public.stamp_service_call() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status = 'acknowledged' and old.status is distinct from 'acknowledged' then
    new.acknowledged_at = now();
  end if;
  if new.status = 'resolved' and old.status is distinct from 'resolved' then
    new.resolved_at = now();
  end if;
  return new;
end;
$$;

create trigger service_calls_stamp before update on public.service_calls
  for each row execute function public.stamp_service_call();
