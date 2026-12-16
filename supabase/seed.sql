-- Seed neutral para demo presencial. Idempotente sobre una base recién migrada.
insert into public.venue_settings (venue_name, venue_subtitle, service_mode) values ('Carta Digital', 'Salón Principal', 'assisted');

insert into public.tables (code, label, zone, seats, sort_order) values
  ('M01', 'Mesa 01', 'Salón', 4, 1),
  ('M02', 'Mesa 02', 'Salón', 4, 2),
  ('M03', 'Mesa 03', 'Salón', 2, 3),
  ('M04', 'Mesa 04', 'Salón', 6, 4),
  ('M05', 'Mesa 05', 'Terraza', 4, 5),
  ('M06', 'Mesa 06', 'Terraza', 2, 6),
  ('M07', 'Barra 07', 'Barra', 2, 7),
  ('M08', 'Barra 08', 'Barra', 2, 8);

-- M01 abierta por defecto para el QR del hub
with s as (
  insert into public.table_sessions (table_id)
  select id from public.tables where code = 'M01'
  returning id, table_id
)
update public.tables t set active_session_id = s.id from s where t.id = s.table_id;

insert into public.categories (name, sort_order) values
  ('Entradas', 1), ('Principales', 2), ('Postres', 3), ('Bebidas', 4);

insert into public.menu_items
  (category_id, name, description, price_cents, image_url, topdown_image_url, plate_diameter_cm, portion_label, dietary_tags, prep_time_min, sort_order)
select c.id, v.name, v.description, v.price_cents, v.image_url, v.topdown, v.plate_cm, v.portion, v.tags, v.prep, v.sort
from (values
  ('Entradas', 'Ensalada mediterránea',
   'Tomates cherry, pepino, aceitunas negras, cebolla morada y queso feta en cubos, con oliva y orégano.',
   980000, 'https://images.unsplash.com/photo-1625944230945-1b7dd3b949ab?w=1200&q=80&fm=webp',
   '/plates/ensalada.webp', 26, '280 g · Porción individual',
   array['Vegetariano', 'Sin TACC'], 8, 1),
  ('Entradas', 'Bowl tibio de salmón',
   'Salmón grillado en cubos, palta, edamame, choclo, repollo morado y huevo de codorniz.',
   1450000, 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=1200&q=80&fm=webp',
   '/plates/bowl-salmon.webp', 18, '450 g · Bowl individual', array['Sin TACC'], 12, 2),
  ('Entradas', 'Crema de calabaza y jengibre',
   'Calabaza asada, leche de coco y jengibre fresco. Terminada con ají y hojas de lima.',
   890000, 'https://images.unsplash.com/photo-1548943487-a2e4e43b4853?w=1200&q=80&fm=webp',
   '/plates/crema.webp', 24, '350 ml · Bowl con plato base', array['Vegano', 'Sin TACC'], 10, 3),
  ('Principales', 'Bife de chorizo con papas rústicas',
   'Corte de 350 g a la parrilla, papas rústicas con romero y sal en escamas.',
   2650000, 'https://images.unsplash.com/photo-1600891964092-4316c288032e?w=1200&q=80&fm=webp',
   '/plates/bife.webp', 28, '350 g · Para 1 persona',
   array['Sin TACC'], 25, 1),
  ('Principales', 'Hamburguesa doble de la casa',
   'Dos medallones de 120 g, cheddar fundido, cebolla, tomate y lechuga en pan de papa.',
   1890000, 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=1200&q=80&fm=webp',
   null, null, null,
   array[]::text[], 18, 2),
  ('Principales', 'Costillas de cerdo glaseadas',
   'Cocción lenta de 8 horas, glaseado de barbacoa ahumada, papas fritas y tomates.',
   2390000, 'https://images.unsplash.com/photo-1544025162-d76694265947?w=1200&q=80&fm=webp',
   null, null, null, array[]::text[], 22, 3),
  ('Principales', 'Penne all''arrabbiata',
   'Pasta seca al dente, salsa de tomate picante, ajo y perejil. Parmesano a elección.',
   1480000, 'https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?w=1200&q=80&fm=webp',
   '/plates/penne.webp', 24, '320 g · Para 1 persona', array['Vegetariano'], 15, 4),
  ('Postres', 'Brownie con helado de crema',
   'Brownie tibio de chocolate semiamargo, dos bochas de helado de crema y salsa de chocolate.',
   920000, 'https://images.unsplash.com/photo-1624353365286-3f8d62daad51?w=1200&q=80&fm=webp',
   '/plates/brownie.webp', 18, 'Brownie 7 × 7 cm · 2 bochas',
   array['Vegetariano'], 8, 1),
  ('Postres', 'Panna cotta de frutillas',
   'Crema cocida de vainilla con frutillas frescas maceradas.',
   780000, 'https://images.unsplash.com/photo-1488477181946-6428a0291777?w=1200&q=80&fm=webp',
   null, null, null, array['Vegetariano', 'Sin TACC'], 5, 2),
  ('Bebidas', 'Limonada de menta y lima',
   'Limón exprimido, lima, menta fresca y soda. 500 ml.',
   520000, 'https://images.unsplash.com/photo-1551538827-9c037cb4f32a?w=1200&q=80&fm=webp',
   null, null, null, array['Vegano', 'Sin TACC'], 4, 1),
  ('Bebidas', 'Jugo de naranja exprimido',
   'Naranjas exprimidas en el momento. 400 ml.',
   480000, 'https://images.unsplash.com/photo-1600271886742-f049cd451bba?w=1200&q=80&fm=webp',
   null, null, null, array['Vegano', 'Sin TACC'], 3, 2),
  ('Bebidas', 'Agua mineral',
   'Con o sin gas. 500 ml.',
   280000, 'https://images.unsplash.com/photo-1523362628745-0c100150b504?w=1200&q=80&fm=webp',
   null, null, null, array['Vegano', 'Sin TACC'], 1, 3)
) as v(category, name, description, price_cents, image_url, topdown, plate_cm, portion, tags, prep, sort)
join public.categories c on c.name = v.category;
