-- Esquema inicial: carta, mesas/sesiones, carrito, comandas, llamados, staff.
create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------- tablas
create table public.venue_settings (
  id uuid primary key default gen_random_uuid(),
  venue_name text not null default 'Carta Digital',
  venue_subtitle text not null default 'Salón Principal',
  accent_color text not null default '#9E472A' check (accent_color ~ '^#[0-9A-Fa-f]{6}$'),
  currency_symbol text not null default '$',
  require_table_pin boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.tables (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  label text not null,
  zone text not null,
  seats int not null default 4 check (seats > 0),
  active_session_id uuid,
  sort_order int not null default 0
);

create table public.table_sessions (
  id uuid primary key default gen_random_uuid(),
  table_id uuid not null references public.tables(id) on delete cascade,
  session_token text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  pin_code text not null default lpad((floor(random() * 10000))::int::text, 4, '0') check (pin_code ~ '^[0-9]{4}$'),
  status text not null default 'open' check (status in ('open', 'closed')),
  opened_at timestamptz not null default now(),
  closed_at timestamptz
);

alter table public.tables
  add constraint tables_active_session_fk
  foreign key (active_session_id) references public.table_sessions(id) on delete set null;

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sort_order int not null default 0,
  is_active boolean not null default true
);

create table public.menu_items (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories(id) on delete restrict,
  name text not null,
  description text not null default '',
  price_cents int not null check (price_cents >= 0),
  image_url text not null,
  model_glb_url text,
  model_usdz_url text,
  dimensions_cm jsonb,
  dietary_tags text[] not null default '{}',
  prep_time_min int not null default 10 check (prep_time_min >= 0),
  is_available boolean not null default true,
  sort_order int not null default 0
);

create table public.cart_items (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.table_sessions(id) on delete cascade,
  menu_item_id uuid not null references public.menu_items(id) on delete cascade,
  quantity int not null check (quantity > 0),
  notes text,
  added_by text not null,
  created_at timestamptz not null default now()
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number bigint generated always as identity unique,
  session_id uuid not null references public.table_sessions(id) on delete cascade,
  table_id uuid not null references public.tables(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'preparing', 'ready', 'delivered', 'cancelled')),
  total_cents int not null check (total_cents >= 0),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  menu_item_id uuid not null references public.menu_items(id) on delete restrict,
  item_name_snapshot text not null,
  unit_price_cents int not null check (unit_price_cents >= 0),
  quantity int not null check (quantity > 0),
  notes text
);

create table public.service_calls (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.table_sessions(id) on delete cascade,
  table_id uuid not null references public.tables(id) on delete cascade,
  call_type text not null
    check (call_type in ('waiter', 'bill_cash', 'bill_card', 'bill_qr', 'cutlery', 'water_ice')),
  status text not null default 'pending' check (status in ('pending', 'acknowledged', 'resolved')),
  created_at timestamptz not null default now(),
  acknowledged_at timestamptz,
  resolved_at timestamptz
);

create table public.staff_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  role text not null check (role in ('admin', 'waiter', 'kitchen'))
);

-- ---------------------------------------------------------------- índices
create unique index table_sessions_one_open_per_table on public.table_sessions (table_id) where status = 'open';
create index table_sessions_table_id_idx on public.table_sessions (table_id);
create index tables_active_session_id_idx on public.tables (active_session_id);
create index menu_items_category_id_idx on public.menu_items (category_id);
create index cart_items_session_id_idx on public.cart_items (session_id);
create index cart_items_menu_item_id_idx on public.cart_items (menu_item_id);
create index orders_session_id_idx on public.orders (session_id);
create index orders_table_id_idx on public.orders (table_id);
create index orders_status_created_idx on public.orders (status, created_at);
create index order_items_order_id_idx on public.order_items (order_id);
create index order_items_menu_item_id_idx on public.order_items (menu_item_id);
create index service_calls_session_id_idx on public.service_calls (session_id);
create index service_calls_table_type_idx on public.service_calls (table_id, call_type, created_at desc);
create index service_calls_status_idx on public.service_calls (status, created_at);

-- ---------------------------------------------------------------- updated_at
create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger venue_settings_updated_at before update on public.venue_settings
  for each row execute function public.set_updated_at();
create trigger orders_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------- roles
create function public.has_role(roles text[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.staff_profiles sp
    where sp.id = (select auth.uid()) and sp.role = any (roles)
  );
$$;
revoke execute on function public.has_role(text[]) from public, anon;
grant execute on function public.has_role(text[]) to authenticated;

-- ---------------------------------------------------------------- privilegios
-- anon: solo lectura; jamás escribe (las escrituras del comensal van por Route Handlers con service role).
revoke all on all tables in schema public from anon;
grant select on public.venue_settings, public.categories, public.menu_items, public.tables,
  public.cart_items, public.orders, public.order_items, public.service_calls to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;

-- ---------------------------------------------------------------- RLS
alter table public.venue_settings enable row level security;
alter table public.tables enable row level security;
alter table public.table_sessions enable row level security;
alter table public.categories enable row level security;
alter table public.menu_items enable row level security;
alter table public.cart_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.service_calls enable row level security;
alter table public.staff_profiles enable row level security;

-- Lectura pública de carta e identidad
create policy "public read venue" on public.venue_settings for select to anon, authenticated using (true);
create policy "public read tables" on public.tables for select to anon, authenticated using (true);
create policy "public read active categories" on public.categories for select to anon using (is_active);
create policy "public read menu" on public.menu_items for select to anon, authenticated using (true);

-- shortcut: anon lee filas de sesión por capability (conocer el session_id); tables.active_session_id es público,
-- así que un tercero podría leer carritos/pedidos ajenos. Upgrade: Supabase anonymous auth + RLS por claim de sesión.
create policy "anon read cart" on public.cart_items for select to anon using (true);
create policy "anon read orders" on public.orders for select to anon using (true);
create policy "anon read order items" on public.order_items for select to anon using (true);
create policy "anon read calls" on public.service_calls for select to anon using (true);

-- Staff
create policy "staff read categories" on public.categories for select to authenticated
  using (public.has_role(array['admin', 'waiter', 'kitchen']));
create policy "admin write venue" on public.venue_settings for all to authenticated
  using (public.has_role(array['admin'])) with check (public.has_role(array['admin']));
create policy "admin write categories" on public.categories for all to authenticated
  using (public.has_role(array['admin'])) with check (public.has_role(array['admin']));
create policy "admin write menu" on public.menu_items for all to authenticated
  using (public.has_role(array['admin'])) with check (public.has_role(array['admin']));
create policy "floor write tables" on public.tables for all to authenticated
  using (public.has_role(array['admin', 'waiter'])) with check (public.has_role(array['admin', 'waiter']));
create policy "floor manage sessions" on public.table_sessions for all to authenticated
  using (public.has_role(array['admin', 'waiter'])) with check (public.has_role(array['admin', 'waiter']));
create policy "staff read cart" on public.cart_items for select to authenticated
  using (public.has_role(array['admin', 'waiter', 'kitchen']));
create policy "staff manage orders" on public.orders for all to authenticated
  using (public.has_role(array['admin', 'waiter', 'kitchen'])) with check (public.has_role(array['admin', 'waiter', 'kitchen']));
create policy "staff manage order items" on public.order_items for all to authenticated
  using (public.has_role(array['admin', 'waiter', 'kitchen'])) with check (public.has_role(array['admin', 'waiter', 'kitchen']));
create policy "floor manage calls" on public.service_calls for all to authenticated
  using (public.has_role(array['admin', 'waiter'])) with check (public.has_role(array['admin', 'waiter']));
create policy "self or admin read profiles" on public.staff_profiles for select to authenticated
  using (id = (select auth.uid()) or public.has_role(array['admin']));
create policy "admin write profiles" on public.staff_profiles for all to authenticated
  using (public.has_role(array['admin'])) with check (public.has_role(array['admin']));

-- ---------------------------------------------------------------- realtime
-- replica identity full: los DELETE/UPDATE llegan con session_id para filtrar suscripciones.
alter table public.cart_items replica identity full;
alter table public.orders replica identity full;
alter table public.service_calls replica identity full;

alter publication supabase_realtime add table
  public.tables, public.table_sessions, public.menu_items, public.cart_items,
  public.orders, public.order_items, public.service_calls, public.venue_settings;

-- ---------------------------------------------------------------- storage
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('dish-images', 'dish-images', true, 3145728, array['image/webp', 'image/jpeg', 'image/png']),
  ('dish-models', 'dish-models', true, 10485760, array['model/gltf-binary', 'model/vnd.usdz+zip'])
on conflict (id) do nothing;
