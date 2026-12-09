-- Operaciones de salón atómicas. security invoker: corren con el usuario logueado, así aplica RLS por rol.
create function public.open_table(p_table_id uuid)
returns table (session_id uuid, pin_code text)
language plpgsql security invoker set search_path = '' as $$
declare
  v_session public.table_sessions%rowtype;
begin
  if not public.has_role(array['admin', 'waiter']) then raise exception 'forbidden'; end if;
  perform 1 from public.tables t where t.id = p_table_id and t.active_session_id is null for update;
  if not found then raise exception 'table_not_free'; end if;

  insert into public.table_sessions (table_id) values (p_table_id) returning * into v_session;
  update public.tables set active_session_id = v_session.id where id = p_table_id;
  return query select v_session.id, v_session.pin_code;
end;
$$;

create function public.close_table(p_table_id uuid)
returns void
language plpgsql security invoker set search_path = '' as $$
declare
  v_session_id uuid;
begin
  if not public.has_role(array['admin', 'waiter']) then raise exception 'forbidden'; end if;
  select t.active_session_id into v_session_id from public.tables t where t.id = p_table_id for update;
  if v_session_id is null then raise exception 'table_not_open'; end if;

  update public.service_calls set status = 'resolved', resolved_at = now()
  where session_id = v_session_id and status in ('pending', 'acknowledged');
  delete from public.cart_items where session_id = v_session_id;
  update public.table_sessions set status = 'closed', closed_at = now() where id = v_session_id;
  update public.tables set active_session_id = null where id = p_table_id;
end;
$$;

revoke execute on function public.open_table(uuid) from public, anon;
revoke execute on function public.close_table(uuid) from public, anon;
grant execute on function public.open_table(uuid) to authenticated;
grant execute on function public.close_table(uuid) to authenticated;
