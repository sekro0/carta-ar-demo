-- Modo de operación: 'assisted' (el comensal arma su selección y llama al mozo; sin comandas desde la mesa)
-- o 'direct' (el comensal envía comandas a cocina).
alter table public.venue_settings
  add column service_mode text not null default 'assisted' check (service_mode in ('assisted', 'direct'));
update public.venue_settings set service_mode = 'assisted';

alter table public.service_calls drop constraint service_calls_call_type_check;
alter table public.service_calls add constraint service_calls_call_type_check
  check (call_type in ('ready_to_order', 'waiter', 'bill_cash', 'bill_card', 'bill_qr', 'cutlery', 'water_ice'));

-- request_service_call ya es genérica por tipo (anti-duplicado + 45 s por grupo): 'ready_to_order' es su propio grupo.

-- Blindaje: en modo asistido ninguna sesión puede crear comandas, aunque se saltee la UI.
create or replace function public.place_order(p_session_id uuid, p_notes text default null)
returns table (id uuid, order_number bigint, total_cents int)
language plpgsql security definer set search_path = '' as $$
declare
  v_table_id uuid;
  v_order public.orders%rowtype;
  v_unavailable text;
begin
  if exists (select 1 from public.venue_settings v where v.service_mode <> 'direct') then
    raise exception 'direct_ordering_disabled';
  end if;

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

-- reset_demo deja la demo en su estado canónico: modo asistido y solo M01 abierta.
create or replace function public.reset_demo()
returns table (session_id uuid, pin_code text)
language plpgsql security definer set search_path = '' as $$
declare
  v_table uuid;
  v_session public.table_sessions%rowtype;
begin
  if not public.has_role(array['admin']) then raise exception 'forbidden'; end if;

  update public.venue_settings set service_mode = 'assisted' where service_mode <> 'assisted';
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
