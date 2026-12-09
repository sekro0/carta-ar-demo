-- Verificación atómica del PIN: bloquea la fila para que intentos en paralelo no salteen el contador.
create function public.verify_table_pin(p_session_id uuid, p_pin text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  s public.table_sessions%rowtype;
begin
  select * into s from public.table_sessions where id = p_session_id and status = 'open' for update;
  if not found then return 'closed'; end if;
  if s.failed_pin_attempts >= 10 then return 'locked'; end if;
  if s.pin_code = p_pin then return 'ok'; end if;
  update public.table_sessions set failed_pin_attempts = failed_pin_attempts + 1 where id = p_session_id;
  return case when s.failed_pin_attempts + 1 >= 10 then 'locked' else 'invalid' end;
end;
$$;
revoke execute on function public.verify_table_pin(uuid, text) from public, anon, authenticated;
grant execute on function public.verify_table_pin(uuid, text) to service_role;
