-- Mapa del salón: centro de cada mesa en % del plano de su zona (null = sin ubicar) y forma para dibujarla.
alter table public.tables
  add column pos_x numeric(5,2) check (pos_x between 0 and 100),
  add column pos_y numeric(5,2) check (pos_y between 0 and 100),
  add column shape text not null default 'square' check (shape in ('square', 'round', 'rect'));
