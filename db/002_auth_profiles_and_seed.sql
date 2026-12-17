-- À exécuter après db/schema.sql, dans l'éditeur SQL Supabase.

-- 1. Crée automatiquement le profil quand un utilisateur s'inscrit.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', 'Membre'))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2. Données de test : uniquement si au moins un compte existe déjà.
do $$
declare
  owner uuid;
begin
  select id into owner from public.profiles order by created_at limit 1;
  if owner is null then
    raise notice 'Aucun profil : créez un compte, puis relancez ce bloc pour ajouter les données de test.';
    return;
  end if;

  insert into public.products (owner_id, title, kind, price_minor, currency, published)
  values
    (owner, 'Pack 50 templates Canva', 'digital', 5000, 'XOF', true),
    (owner, 'Guide : vendre en FCFA', 'ebook', 3000, 'XOF', true);

  insert into public.communities (owner_id, name, description)
  values (owner, 'Entrepreneurs Okours', 'Chiffres, retours d''expérience et entraide.');

  insert into public.channels (community_id, name)
  select c.id, 'général' from public.communities c where c.owner_id = owner and c.name = 'Entrepreneurs Okours';

  insert into public.memberships (community_id, user_id)
  select c.id, owner from public.communities c where c.owner_id = owner and c.name = 'Entrepreneurs Okours';
end $$;
