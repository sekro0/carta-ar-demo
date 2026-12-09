-- Comanda atómica: carrito -> orders + order_items (snapshot) y vaciado del carrito, en una transacción.
-- El lock sobre la sesión serializa envíos simultáneos desde varios celulares de la misma mesa.
create function public.place_order(p_session_id uuid, p_notes text default null)
returns table (id uuid, order_number bigint, total_cents int)
language plpgsql security definer set search_path = '' as $$
declare
  v_table_id uuid;
  v_order public.orders%rowtype;
  v_unavailable text;
begin
  select s.table_id into v_table_id from public.table_sessions s
  where s.id = p_session_id and s.status = 'open' for update;
  if not found then raise exception 'session_closed'; end if;

  if not exists (select 1 from public.cart_items c where c.session_id = p_session_id) then
    raise exception 'empty_cart';
  end if;

  select m.name into v_unavailable
  from public.cart_items c join public.menu_items m on m.id = c.menu_item_id
  where c.session_id = p_session_id and not m.is_available
  limit 1;
  if v_unavailable is not null then raise exception 'dish_unavailable:%', v_unavailable; end if;

  insert into public.orders (session_id, table_id, total_cents, notes)
  select p_session_id, v_table_id, sum(m.price_cents * c.quantity), nullif(trim(p_notes), '')
  from public.cart_items c join public.menu_items m on m.id = c.menu_item_id
  where c.session_id = p_session_id
  returning * into v_order;

  insert into public.order_items (order_id, menu_item_id, item_name_snapshot, unit_price_cents, quantity, notes)
  select v_order.id, m.id, m.name, m.price_cents, c.quantity, c.notes
  from public.cart_items c join public.menu_items m on m.id = c.menu_item_id
  where c.session_id = p_session_id
  order by c.created_at;

  delete from public.cart_items c where c.session_id = p_session_id;

  return query select v_order.id, v_order.order_number, v_order.total_cents;
end;
$$;

-- Llamado con anti-spam: devuelve el llamado existente si hay uno abierto del mismo tipo en la mesa
-- o si se envió uno en los últimos 45 s. Los pedidos de cuenta (bill_*) cuentan como un mismo tipo.
create function public.request_service_call(p_session_id uuid, p_call_type text)
returns table (
  id uuid, call_type text, status text, created_at timestamptz,
  acknowledged_at timestamptz, resolved_at timestamptz, created boolean
)
language plpgsql security definer set search_path = '' as $$
declare
  v_table_id uuid;
  v_call public.service_calls%rowtype;
  v_group text := case when p_call_type like 'bill\_%' then 'bill' else p_call_type end;
begin
  select s.table_id into v_table_id from public.table_sessions s
  where s.id = p_session_id and s.status = 'open' for update;
  if not found then raise exception 'session_closed'; end if;

  select * into v_call from public.service_calls sc
  where sc.table_id = v_table_id
    and (case when sc.call_type like 'bill\_%' then 'bill' else sc.call_type end) = v_group
    and (sc.status in ('pending', 'acknowledged') or sc.created_at > now() - interval '45 seconds')
  order by sc.created_at desc
  limit 1;

  if found then
    return query select v_call.id, v_call.call_type, v_call.status, v_call.created_at,
      v_call.acknowledged_at, v_call.resolved_at, false;
    return;
  end if;

  insert into public.service_calls (session_id, table_id, call_type)
  values (p_session_id, v_table_id, p_call_type)
  returning * into v_call;

  return query select v_call.id, v_call.call_type, v_call.status, v_call.created_at,
    v_call.acknowledged_at, v_call.resolved_at, true;
end;
$$;

revoke execute on function public.place_order(uuid, text) from public, anon, authenticated;
revoke execute on function public.request_service_call(uuid, text) from public, anon, authenticated;
grant execute on function public.place_order(uuid, text) to service_role;
grant execute on function public.request_service_call(uuid, text) to service_role;

-- order_items: DELETE/UPDATE con order_id para filtrar suscripciones
alter table public.order_items replica identity full;
