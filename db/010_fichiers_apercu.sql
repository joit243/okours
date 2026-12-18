-- 010 : pièces jointes des produits et cours (vidéo, audio, ebook, tout fichier),
-- réservées aux acheteurs ; aperçu public du programme sans dévoiler le contenu payant.

-- 1. Qui a accès au contenu d'un produit : son créateur, l'équipe, un acheteur (commande payée),
--    ou tout membre connecté si le produit publié est gratuit.
create or replace function public.has_product_access(p uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.products pr
    where pr.id = p and (
      pr.owner_id = auth.uid()
      or public.is_staff()
      or (pr.published and pr.price_minor = 0 and auth.uid() is not null)
      or exists (select 1 from public.orders o where o.product_id = pr.id and o.buyer_id = auth.uid() and o.status = 'payee')
    )
  );
$$;
grant execute on function public.has_product_access(uuid) to anon, authenticated;

-- 2. Leçons : contenu et vidéo réservés à ceux qui ont accès ; le programme (titres) reste public.
drop policy if exists "leçon visible" on public.lessons;
create policy "leçon visible par qui a accès" on public.lessons for select using (public.has_product_access(product_id));

create or replace function public.product_outline(p uuid)
returns table (lesson_id uuid, "position" integer, title text, has_video boolean, has_content boolean)
language sql stable security definer set search_path = public as $$
  select l.id, l.position, l.title, l.video_url is not null, l.content is not null
  from public.lessons l join public.products pr on pr.id = l.product_id
  where l.product_id = p and (pr.published or pr.owner_id = auth.uid() or public.is_staff())
  order by l.position;
$$;
grant execute on function public.product_outline(uuid) to anon, authenticated;

-- 3. Fichiers joints (liste publique pour l'aperçu ; le fichier lui-même est protégé).
create table if not exists public.product_files (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  lesson_id uuid references public.lessons (id) on delete set null,
  name text not null check (length(name) between 1 and 200),
  path text not null unique,
  mime text,
  size bigint,
  is_preview boolean not null default false,
  position integer not null default 1,
  created_at timestamptz not null default now()
);
alter table public.product_files enable row level security;
create policy "fichier listé si produit visible" on public.product_files for select using (
  exists (select 1 from public.products pr where pr.id = product_id and (pr.published or pr.owner_id = auth.uid())) or public.is_staff());
create policy "fichier ajouté par le créateur" on public.product_files for insert with check (
  exists (select 1 from public.products pr where pr.id = product_id and pr.owner_id = auth.uid())
  and split_part(path, '/', 1) = auth.uid()::text and split_part(path, '/', 2) = product_id::text);
create policy "fichier modifié par le créateur" on public.product_files for update
  using (exists (select 1 from public.products pr where pr.id = product_id and pr.owner_id = auth.uid()))
  with check (exists (select 1 from public.products pr where pr.id = product_id and pr.owner_id = auth.uid()));
create policy "fichier supprimé par le créateur ou l'admin" on public.product_files for delete using (
  exists (select 1 from public.products pr where pr.id = product_id and pr.owner_id = auth.uid()) or public.is_admin());

-- 4. Stockage privé : 50 Mo par fichier ; chemin = <créateur>/<produit>/<fichier>.
insert into storage.buckets (id, name, public, file_size_limit)
values ('fichiers', 'fichiers', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = 52428800;

drop policy if exists "fichier produit envoyé par son créateur" on storage.objects;
create policy "fichier produit envoyé par son créateur" on storage.objects for insert to authenticated
  with check (bucket_id = 'fichiers' and (storage.foldername(name))[1] = auth.uid()::text
    and exists (select 1 from public.products pr where pr.id::text = (storage.foldername(name))[2] and pr.owner_id = auth.uid()));
drop policy if exists "fichier produit lu par qui a accès" on storage.objects;
create policy "fichier produit lu par qui a accès" on storage.objects for select
  using (bucket_id = 'fichiers' and (
    (storage.foldername(name))[1] = auth.uid()::text
    or exists (select 1 from public.product_files f where f.path = objects.name and (f.is_preview or public.has_product_access(f.product_id)))
  ));
drop policy if exists "fichier produit supprimé par son créateur" on storage.objects;
create policy "fichier produit supprimé par son créateur" on storage.objects for delete
  using (bucket_id = 'fichiers' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
