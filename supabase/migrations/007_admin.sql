-- Admin: subida de assets, realtime de categorías y reinicio del escenario de demo.

create policy "admin upload dish assets" on storage.objects for insert to authenticated
  with check (bucket_id in ('dish-images', 'dish-models') and public.has_role(array['admin']));
create policy "admin update dish assets" on storage.objects for update to authenticated
  using (bucket_id in ('dish-images', 'dish-models') and public.has_role(array['admin']));
create policy "admin delete dish assets" on storage.objects for delete to authenticated
  using (bucket_id in ('dish-images', 'dish-models') and public.has_role(array['admin']));

alter publication supabase_realtime add table public.categories;

-- Deja el salón limpio: sin sesiones, carritos, comandas ni llamados, y M01 abierta con sesión nueva.
-- security definer porque borra filas que RLS no deja tocar al admin (cart_items); el rol se valida adentro.
create function public.reset_demo()
returns table (session_id uuid, pin_code text)
language plpgsql security definer set search_path = '' as $$
declare
  v_table uuid;
  v_session public.table_sessions%rowtype;
begin
  if not public.has_role(array['admin']) then raise exception 'forbidden'; end if;

  update public.tables set active_session_id = null where active_session_id is not null;
  -- cascade: cart_items, orders -> order_items, service_calls
  delete from public.table_sessions where true;

  select id into v_table from public.tables where code = 'M01';
  if v_table is null then raise exception 'm01_missing'; end if;
  insert into public.table_sessions (table_id) values (v_table) returning * into v_session;
  update public.tables set active_session_id = v_session.id where id = v_table;
  return query select v_session.id, v_session.pin_code;
end;
$$;

revoke execute on function public.reset_demo() from public, anon;
grant execute on function public.reset_demo() to authenticated;
