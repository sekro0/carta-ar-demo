-- "Ver en tu plato": foto cenital real + diámetro del plato reemplazan a los modelos 3D.
-- Convención: el borde de la foto cenital (o su lienzo, si es PNG sin fondo) es el borde del plato.

alter table public.menu_items
  add column topdown_image_url text,
  add column plate_diameter_cm int check (plate_diameter_cm between 8 and 60),
  add column portion_label text check (char_length(portion_label) <= 60);

-- El ancho del modelo era el ancho del plato: se conserva como diámetro antes de borrar la columna.
update public.menu_items
set plate_diameter_cm = least(60, greatest(8, round((dimensions_cm ->> 'width')::numeric)::int))
where jsonb_typeof(dimensions_cm -> 'width') = 'number';

alter table public.menu_items
  drop column model_glb_url,
  drop column model_usdz_url,
  drop column dimensions_cm;

-- Storage: solo dish-images (foto de carta y cenital). El bucket dish-models se vacía y borra por la Storage API.
drop policy "admin upload dish assets" on storage.objects;
drop policy "admin update dish assets" on storage.objects;
drop policy "admin delete dish assets" on storage.objects;
drop policy "admin read dish assets" on storage.objects;

create policy "admin upload dish images" on storage.objects for insert to authenticated
  with check (bucket_id = 'dish-images' and public.has_role(array['admin']));
create policy "admin update dish images" on storage.objects for update to authenticated
  using (bucket_id = 'dish-images' and public.has_role(array['admin']));
create policy "admin delete dish images" on storage.objects for delete to authenticated
  using (bucket_id = 'dish-images' and public.has_role(array['admin']));
-- storage.remove() primero selecciona los objetos: sin SELECT por RLS no borra nada.
create policy "admin read dish images" on storage.objects for select to authenticated
  using (bucket_id = 'dish-images' and public.has_role(array['admin']));

-- Solo se borra vacío; si Storage protege el borrado directo, queda para `storage.deleteBucket('dish-models')`.
do $$
begin
  delete from storage.buckets where id = 'dish-models';
exception when others then
  raise notice 'dish-models no se borró: %', sqlerrm;
end $$;

update storage.buckets
set file_size_limit = 4194304, allowed_mime_types = array['image/webp', 'image/jpeg', 'image/png']
where id = 'dish-images';
