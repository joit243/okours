-- 012 : liens joints (YouTube, Google Drive, Dropbox…) à côté des fichiers envoyés.
-- Un lien est une ligne de product_files sans chemin de stockage, avec une adresse « url ».
-- L'adresse n'est jamais lisible directement : seul qui a accès au produit (ou si c'est un extrait gratuit)
-- l'obtient par open_product_link.

alter table public.product_files alter column path drop not null;
alter table public.product_files add column if not exists url text;
alter table public.product_files add column if not exists is_link boolean generated always as (url is not null) stored;
alter table public.product_files drop constraint if exists product_files_path_ou_url;
alter table public.product_files add constraint product_files_path_ou_url check (
  (path is not null and url is null) or (path is null and url ~ '^https://\S+$' and length(url) <= 2000));

drop policy if exists "fichier ajouté par le créateur" on public.product_files;
create policy "fichier ajouté par le créateur" on public.product_files for insert with check (
  exists (select 1 from public.products pr where pr.id = product_id and pr.owner_id = auth.uid())
  and (
    (path is null and url is not null)
    or (split_part(path, '/', 1) = auth.uid()::text and split_part(path, '/', 2) = product_id::text)
  ));

-- La colonne url est cachée : on ne donne la lecture que des autres colonnes.
revoke select on public.product_files from anon, authenticated;
grant select (id, product_id, lesson_id, name, path, mime, size, is_preview, position, created_at, is_link)
  on public.product_files to anon, authenticated;
grant insert, update, delete on public.product_files to authenticated;

create or replace function public.open_product_link(p_file uuid)
returns text language sql stable security definer set search_path = public as $$
  select f.url from public.product_files f
  where f.id = p_file and f.url is not null
    and (f.is_preview or public.has_product_access(f.product_id));
$$;
revoke all on function public.open_product_link(uuid) from public;
grant execute on function public.open_product_link(uuid) to anon, authenticated;
