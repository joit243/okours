-- Espace administrateur. À exécuter après 002.

-- 1. Drapeau administrateur.
alter table public.profiles add column if not exists is_admin boolean not null default false;

-- 2. Un utilisateur ne peut modifier que son nom et son pays : ni son rôle, ni le drapeau admin.
revoke update on public.profiles from authenticated, anon;
grant update (full_name, country_code) on public.profiles to authenticated;

-- 3. Test « suis-je admin ? » sans récursion RLS.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- 4. Lecture et modération par les admins.
create policy "admin lit les candidatures" on public.trainer_applications for select using (public.is_admin());
create policy "admin lit tous les produits" on public.products for select using (public.is_admin());
create policy "admin modère les produits" on public.products for update using (public.is_admin()) with check (public.is_admin());
create policy "admin supprime les communautés" on public.communities for delete using (public.is_admin());
create policy "admin lit les commandes" on public.orders for select using (public.is_admin());

-- 5. Actions admin via fonctions contrôlées.
create or replace function public.admin_set_role(target uuid, new_role public.account_role)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'Réservé aux administrateurs'; end if;
  update public.profiles set role = new_role where id = target;
end;
$$;

create or replace function public.admin_review_application(application uuid, decision public.trainer_status)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  applicant uuid;
begin
  if not public.is_admin() then raise exception 'Réservé aux administrateurs'; end if;
  update public.trainer_applications set status = decision where id = application returning user_id into applicant;
  if applicant is not null then
    update public.profiles set is_trainer = (decision = 'approuve') where id = applicant;
  end if;
end;
$$;

revoke execute on function public.admin_set_role(uuid, public.account_role) from public, anon;
revoke execute on function public.admin_review_application(uuid, public.trainer_status) from public, anon;
grant execute on function public.admin_set_role(uuid, public.account_role) to authenticated;
grant execute on function public.admin_review_application(uuid, public.trainer_status) to authenticated;

-- 6. La fonction de déclencheur n'a pas à être appelée directement.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
