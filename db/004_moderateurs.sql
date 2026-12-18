-- Modérateurs et tableau de bord créateur. À exécuter après 003.

-- 1. Drapeau modérateur (seul un admin peut le changer, via admin_set_moderator).
alter table public.profiles add column if not exists is_moderator boolean not null default false;

-- 2. « Fait partie de l'équipe » = admin ou modérateur.
create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select is_admin or is_moderator from public.profiles where id = auth.uid()), false);
$$;
revoke execute on function public.is_staff() from public, anon;
grant execute on function public.is_staff() to authenticated;

-- 3. Les modérateurs voient l'activité : candidatures, tous les produits, toutes les commandes,
--    et peuvent publier ou retirer un produit.
create policy "equipe lit les candidatures" on public.trainer_applications for select using (public.is_staff());
create policy "equipe lit tous les produits" on public.products for select using (public.is_staff());
create policy "equipe modere les produits" on public.products for update using (public.is_staff()) with check (public.is_staff());
create policy "equipe lit les commandes" on public.orders for select using (public.is_staff());

-- 4. Un créateur voit les commandes de ses propres produits (qui a acheté).
create policy "commande visible par le vendeur" on public.orders for select
  using (exists (select 1 from public.products p where p.id = product_id and p.owner_id = auth.uid()));

-- 5. Nommer ou retirer un modérateur : réservé aux admins.
create or replace function public.admin_set_moderator(target uuid, value boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'Réservé aux administrateurs'; end if;
  update public.profiles set is_moderator = value where id = target;
end;
$$;
revoke execute on function public.admin_set_moderator(uuid, boolean) from public, anon;
grant execute on function public.admin_set_moderator(uuid, boolean) to authenticated;
