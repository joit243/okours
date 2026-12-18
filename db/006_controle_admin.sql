-- Contrôle total de l'admin, fin d'abonnement et suspension. À exécuter après 005.

-- 1. Date de fin d'abonnement et suspension.
alter table public.profiles
  add column if not exists subscription_ends_at timestamptz,
  add column if not exists is_suspended boolean not null default false;

-- 2. Un compte suspendu perd ses droits, admin compris ; un abonnement expiré ne donne plus accès.
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin and not is_suspended from public.profiles where id = auth.uid()), false);
$$;
create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select (is_admin or is_moderator) and not is_suspended from public.profiles where id = auth.uid()), false);
$$;
create or replace function public.has_active_subscription()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select role <> 'visiteur' and not is_suspended and subscription_ends_at > now() from public.profiles where id = auth.uid()), false);
$$;
create or replace function public.can_sell()
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_active_subscription() or public.is_staff();
$$;
create or replace function public.can_host_community()
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or (public.has_active_subscription()
    and coalesce((select role = 'membre' from public.profiles where id = auth.uid()), false));
$$;
revoke execute on function public.has_active_subscription() from public, anon;
grant execute on function public.has_active_subscription() to authenticated;

-- 3. Activation d'une demande : 30 jours, ajoutés à la date de fin si l'abonnement court encore (renouvellement).
create or replace function public.admin_review_subscription(request uuid, approve boolean)
returns void language plpgsql security definer set search_path = public as $$
declare r public.subscription_requests;
begin
  if not public.is_admin() then raise exception 'Réservé aux administrateurs'; end if;
  select * into r from public.subscription_requests where id = request for update;
  if r.id is null then raise exception 'Demande introuvable'; end if;
  update public.subscription_requests set status = case when approve then 'active' else 'refusee' end where id = request;
  if approve then
    update public.subscription_requests set status = 'annulee' where user_id = r.user_id and status = 'active' and id <> request;
    update public.profiles
      set role = r.plan,
          subscription_ends_at = greatest(coalesce(subscription_ends_at, now()), now()) + interval '30 days'
      where id = r.user_id;
  end if;
end;
$$;

-- 4. Changer la formule : 30 jours si aucun abonnement en cours ; visiteur = plus d'abonnement.
create or replace function public.admin_set_role(target uuid, new_role public.account_role)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Réservé aux administrateurs'; end if;
  update public.profiles
    set role = new_role,
        subscription_ends_at = case
          when new_role = 'visiteur' then null
          when subscription_ends_at is null or subscription_ends_at < now() then now() + interval '30 days'
          else subscription_ends_at end
    where id = target;
end;
$$;

-- 5. Modifier la date de fin (null = aucun abonnement actif).
create or replace function public.admin_set_subscription_end(target uuid, ends_at timestamptz)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Réservé aux administrateurs'; end if;
  update public.profiles set subscription_ends_at = ends_at where id = target;
end;
$$;

-- 6. Suspendre / réactiver un compte (révoquer l'accès). Pas sur soi-même.
create or replace function public.admin_set_suspended(target uuid, value boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Réservé aux administrateurs'; end if;
  if target = auth.uid() then raise exception 'Vous ne pouvez pas suspendre votre propre compte'; end if;
  update public.profiles set is_suspended = value where id = target;
end;
$$;

-- 7. Supprimer définitivement un compte (et ses produits, boutique, communautés…). Pas sur soi-même.
create or replace function public.admin_delete_user(target uuid)
returns void language plpgsql security definer set search_path = public, auth as $$
begin
  if not public.is_admin() then raise exception 'Réservé aux administrateurs'; end if;
  if target = auth.uid() then raise exception 'Vous ne pouvez pas supprimer votre propre compte'; end if;
  if exists (select 1 from public.orders where buyer_id = target) then
    raise exception 'Ce compte a des commandes : suspendez-le plutôt que de le supprimer';
  end if;
  delete from auth.users where id = target;
end;
$$;

revoke execute on function public.admin_set_subscription_end(uuid, timestamptz) from public, anon;
revoke execute on function public.admin_set_suspended(uuid, boolean) from public, anon;
revoke execute on function public.admin_delete_user(uuid) from public, anon;
grant execute on function public.admin_set_subscription_end(uuid, timestamptz) to authenticated;
grant execute on function public.admin_set_suspended(uuid, boolean) to authenticated;
grant execute on function public.admin_delete_user(uuid) to authenticated;

-- 8. L'admin modifie et supprime tout contenu.
create policy "admin supprime les produits" on public.products for delete using (public.is_admin());
create policy "admin modifie les boutiques" on public.stores for update using (public.is_admin()) with check (public.is_admin());
create policy "admin supprime les boutiques" on public.stores for delete using (public.is_admin());
create policy "admin gère les leçons" on public.lessons for all using (public.is_admin()) with check (public.is_admin());
create policy "admin modifie les communautés" on public.communities for update using (public.is_admin()) with check (public.is_admin());
create policy "admin gère les salons" on public.channels for all using (public.is_admin()) with check (public.is_admin());
create policy "admin supprime les messages" on public.messages for delete using (public.is_admin());
create policy "admin supprime les candidatures" on public.trainer_applications for delete using (public.is_admin());
