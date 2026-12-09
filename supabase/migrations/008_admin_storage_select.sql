-- storage.remove() primero selecciona los objetos: sin SELECT por RLS devuelve [] y no borra nada.
create policy "admin read dish assets" on storage.objects for select to authenticated
  using (bucket_id in ('dish-images', 'dish-models') and public.has_role(array['admin']));
