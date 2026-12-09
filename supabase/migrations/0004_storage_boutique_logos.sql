-- Create public storage bucket for boutique logo uploads
insert into storage.buckets (id, name, public)
values ('boutique-assets', 'boutique-assets', true)
on conflict (id) do nothing;

-- Allow authenticated owner to upload, update, and delete files in boutique-assets
create policy "Owner can upload boutique assets"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'boutique-assets' and auth.uid() is not null);

create policy "Owner can update boutique assets"
  on storage.objects for update to authenticated
  using (bucket_id = 'boutique-assets' and auth.uid() is not null);

create policy "Owner can delete boutique assets"
  on storage.objects for delete to authenticateds
  using (bucket_id = 'boutique-assets' and auth.uid() is not null);

create policy "Public read access for boutique assets"
  on storage.objects for select to public
  using (bucket_id = 'boutique-assets');

