-- Parcours complets : compte, abonnements, boutiques, cours et leçons, rôles d'équipe. À exécuter après 004.

-- 1. Profil enrichi (photo, bio, ville) et rôles d'équipe donnés par l'admin.
alter table public.profiles
  add column if not exists avatar_url text,
  add column if not exists bio text,
  add column if not exists city text,
  add column if not exists is_collaborator boolean not null default false,
  add column if not exists is_partner boolean not null default false;
grant update (full_name, country_code, avatar_url, bio, city) on public.profiles to authenticated;

-- 2. Un admin attribue ou retire un rôle d'équipe. Il ne peut pas se retirer lui-même le rôle admin.
create or replace function public.admin_set_flag(target uuid, flag text, value boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'Réservé aux administrateurs'; end if;
  if flag = 'admin' and target = auth.uid() and not value then raise exception 'Vous ne pouvez pas retirer votre propre accès admin'; end if;
  case flag
    when 'admin' then update public.profiles set is_admin = value where id = target;
    when 'moderateur' then update public.profiles set is_moderator = value where id = target;
    when 'formateur' then update public.profiles set is_trainer = value where id = target;
    when 'collaborateur' then update public.profiles set is_collaborator = value where id = target;
    when 'partenaire' then update public.profiles set is_partner = value where id = target;
    else raise exception 'Rôle inconnu : %', flag;
  end case;
end;
$$;
revoke execute on function public.admin_set_flag(uuid, text, boolean) from public, anon;
grant execute on function public.admin_set_flag(uuid, text, boolean) to authenticated;

-- 3. Demandes d'abonnement. Le paiement Chariow n'est pas encore branché :
--    la demande reste « en_attente » jusqu'à son activation par un admin.
create table if not exists public.subscription_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  plan public.account_role not null check (plan <> 'visiteur'),
  status text not null default 'en_attente' check (status in ('en_attente', 'active', 'refusee', 'annulee')),
  created_at timestamptz not null default now()
);
alter table public.subscription_requests enable row level security;
create policy "demande visible par son auteur" on public.subscription_requests for select using (auth.uid() = user_id or public.is_staff());
create policy "demande créée par son auteur" on public.subscription_requests for insert with check (auth.uid() = user_id and status = 'en_attente');
create policy "demande annulée par son auteur" on public.subscription_requests for update
  using (auth.uid() = user_id and status = 'en_attente') with check (auth.uid() = user_id and status = 'annulee');

create or replace function public.admin_review_subscription(request uuid, approve boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare r public.subscription_requests;
begin
  if not public.is_admin() then raise exception 'Réservé aux administrateurs'; end if;
  select * into r from public.subscription_requests where id = request for update;
  if r.id is null then raise exception 'Demande introuvable'; end if;
  update public.subscription_requests set status = case when approve then 'active' else 'refusee' end where id = request;
  if approve then
    update public.subscription_requests set status = 'annulee' where user_id = r.user_id and status = 'active' and id <> request;
    update public.profiles set role = r.plan where id = r.user_id;
  end if;
end;
$$;
revoke execute on function public.admin_review_subscription(uuid, boolean) from public, anon;
grant execute on function public.admin_review_subscription(uuid, boolean) to authenticated;

-- 4. Qui peut vendre : un abonné (pas visiteur) ou l'équipe.
create or replace function public.can_sell()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select role <> 'visiteur' or is_admin or is_moderator from public.profiles where id = auth.uid()), false);
$$;
-- Qui peut créer une communauté : plan Membre ou admin.
create or replace function public.can_host_community()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'membre' or is_admin from public.profiles where id = auth.uid()), false);
$$;
revoke execute on function public.can_sell() from public, anon;
revoke execute on function public.can_host_community() from public, anon;
grant execute on function public.can_sell() to authenticated;
grant execute on function public.can_host_community() to authenticated;

-- 5. Boutiques : une par créateur.
create table if not exists public.stores (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references public.profiles (id) on delete cascade,
  name text not null check (length(name) between 2 and 80),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,60}$'),
  description text,
  created_at timestamptz not null default now()
);
alter table public.stores enable row level security;
create policy "boutique visible par tous" on public.stores for select using (true);
create policy "boutique créée par un vendeur" on public.stores for insert with check (auth.uid() = owner_id and public.can_sell());
create policy "boutique modifiée par son propriétaire" on public.stores for update using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

-- 6. Produits : description ; création réservée aux vendeurs ; seule l'équipe publie.
alter table public.products add column if not exists description text;
alter table public.products drop constraint if exists products_kind_check;
alter table public.products add constraint products_kind_check check (kind in ('digital', 'ebook', 'template', 'licence', 'bundle', 'service', 'course'));
drop policy if exists "produit géré par son créateur" on public.products;
create policy "produit lu par son créateur" on public.products for select using (auth.uid() = owner_id);
create policy "produit créé par un vendeur" on public.products for insert with check (auth.uid() = owner_id and public.can_sell());
create policy "produit modifié par son créateur" on public.products for update using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "produit supprimé par son créateur" on public.products for delete using (auth.uid() = owner_id);

create or replace function public.keep_publication_for_staff()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.is_staff() then
    new.published := case when tg_op = 'INSERT' then false else old.published end;
  end if;
  return new;
end;
$$;
revoke execute on function public.keep_publication_for_staff() from public, anon, authenticated;
drop trigger if exists products_publication on public.products;
create trigger products_publication before insert or update on public.products
  for each row execute function public.keep_publication_for_staff();

-- 7. Leçons d'un cours (produit de type « course »).
create table if not exists public.lessons (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  position integer not null default 1,
  title text not null,
  content text,
  video_url text,
  created_at timestamptz not null default now()
);
alter table public.lessons enable row level security;
create policy "leçon visible" on public.lessons for select using (
  exists (select 1 from public.products p where p.id = product_id and (p.published or p.owner_id = auth.uid())) or public.is_staff());
create policy "leçon gérée par l'auteur du cours" on public.lessons for all
  using (exists (select 1 from public.products p where p.id = product_id and p.owner_id = auth.uid()))
  with check (exists (select 1 from public.products p where p.id = product_id and p.owner_id = auth.uid()));

-- 8. Communautés : création réservée au plan Membre (ou admin), gestion aussi par l'admin.
drop policy if exists "communauté créée par son propriétaire" on public.communities;
create policy "communauté créée par un membre" on public.communities for insert with check (auth.uid() = owner_id and public.can_host_community());

-- 9. Photos de profil (stockage public, chacun écrit dans son dossier).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
create policy "avatar envoyé par son propriétaire" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatar remplacé par son propriétaire" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatar supprimé par son propriétaire" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
