-- 013 : l'envoi d'images avec remplacement (upsert) exige aussi le droit de lecture sur ses propres fichiers.
-- Sans cette règle : « new row violates row-level security policy » à l'envoi du logo de boutique ou de la photo de profil.
drop policy if exists "avatar lu par son propriétaire" on storage.objects;
create policy "avatar lu par son propriétaire" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
