-- 007 : paiements Chariow (abonnements, produits, cours) et commission de 2 %.
-- Les écritures passent par des fonctions réservées au serveur Okours :
-- elles exigent un jeton secret (variable OKOURS_PAYMENT_TOKEN sur Vercel),
-- dont seule l'empreinte SHA-256 est gardée en base, dans une table illisible par l'API.

-- 1. Réglages privés (aucune politique : personne ne peut les lire via l'API).
create table if not exists public.private_settings (
  key text primary key,
  value text not null
);
alter table public.private_settings enable row level security;
revoke all on public.private_settings from anon, authenticated;

create or replace function public.payment_token_ok(p_token text)
returns boolean language sql stable security definer set search_path = public as $$
  select p_token is not null and length(p_token) >= 32 and exists (
    select 1 from public.private_settings
    where key = 'payment_token_sha256' and value = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
  );
$$;
revoke all on function public.payment_token_ok(text) from public, anon, authenticated;

-- 2. Paiements.
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('abonnement', 'produit')),
  plan public.account_role check (plan is null or plan <> 'visiteur'),
  product_id uuid references public.products (id) on delete set null,
  chariow_product_id text not null,
  chariow_sale_id text unique,
  status text not null default 'en_attente' check (status in ('en_attente', 'payee', 'echouee', 'abandonnee')),
  amount numeric,
  currency text,
  created_at timestamptz not null default now(),
  confirmed_at timestamptz,
  check ((kind = 'abonnement' and plan is not null) or (kind = 'produit' and product_id is not null))
);
alter table public.payments enable row level security;
drop policy if exists "paiement visible par son auteur" on public.payments;
create policy "paiement visible par son auteur" on public.payments for select using (auth.uid() = user_id or public.is_staff());

-- Paiements traités (anti-doublon des notifications Chariow).
create table if not exists public.pulse_deliveries (
  delivery_id text primary key,
  received_at timestamptz not null default now()
);
alter table public.pulse_deliveries enable row level security;
revoke all on public.pulse_deliveries from anon, authenticated;

-- 3. Démarrer un paiement (appelé par le serveur après création du checkout Chariow).
create or replace function public.payment_start(
  p_token text, p_id uuid, p_user uuid, p_kind text, p_plan public.account_role,
  p_product uuid, p_chariow_product text, p_sale text, p_amount numeric, p_currency text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.payment_token_ok(p_token) then raise exception 'Accès refusé'; end if;
  insert into public.payments (id, user_id, kind, plan, product_id, chariow_product_id, chariow_sale_id, amount, currency)
  values (p_id, p_user, p_kind, p_plan, p_product, p_chariow_product, p_sale, p_amount, p_currency);
end;
$$;

-- 4. Retrouver un paiement (page de retour après Chariow).
create or replace function public.payment_lookup(p_token text, p_id uuid)
returns table (user_id uuid, kind text, plan public.account_role, product_id uuid, chariow_sale_id text, status text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.payment_token_ok(p_token) then raise exception 'Accès refusé'; end if;
  return query select p.user_id, p.kind, p.plan, p.product_id, p.chariow_sale_id, p.status from public.payments p where p.id = p_id;
end;
$$;

-- 5. Confirmer (statut lu directement chez Chariow par le serveur, jamais sur la parole du navigateur).
--    Payé : abonnement +30 jours, ou commande enregistrée avec 2 % de commission. Idempotent.
create or replace function public.payment_confirm(
  p_token text, p_sale text, p_status text, p_amount numeric, p_currency text)
returns text language plpgsql security definer set search_path = public as $$
declare pay public.payments;
begin
  if not public.payment_token_ok(p_token) then raise exception 'Accès refusé'; end if;
  select * into pay from public.payments where chariow_sale_id = p_sale for update;
  if pay.id is null then return 'inconnu'; end if;
  if pay.status = 'payee' then return 'deja_payee'; end if;

  if p_status in ('completed', 'settled') then
    update public.payments
      set status = 'payee', confirmed_at = now(),
          amount = coalesce(p_amount, amount), currency = coalesce(p_currency, currency)
      where id = pay.id;
    if pay.kind = 'abonnement' then
      update public.subscription_requests set status = 'annulee'
        where user_id = pay.user_id and status in ('en_attente', 'active');
      insert into public.subscription_requests (user_id, plan, status) values (pay.user_id, pay.plan, 'active');
      update public.profiles
        set role = pay.plan,
            subscription_ends_at = greatest(coalesce(subscription_ends_at, now()), now()) + interval '30 days'
        where id = pay.user_id;
    else
      insert into public.orders (buyer_id, product_id, amount_minor, commission_minor, status, chariow_order_id)
      values (pay.user_id, pay.product_id,
              round(coalesce(p_amount, pay.amount, 0))::int,
              round(coalesce(p_amount, pay.amount, 0) * 0.02)::int,
              'payee', p_sale);
    end if;
    return 'payee';
  elsif p_status = 'failed' then
    update public.payments set status = 'echouee' where id = pay.id;
    return 'echouee';
  elsif p_status = 'abandoned' then
    update public.payments set status = 'abandonnee' where id = pay.id;
    return 'abandonnee';
  end if;
  return 'en_attente';
end;
$$;

-- 6. Anti-doublon des notifications : true si la livraison est nouvelle.
create or replace function public.pulse_seen(p_token text, p_delivery text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not public.payment_token_ok(p_token) then raise exception 'Accès refusé'; end if;
  insert into public.pulse_deliveries (delivery_id) values (p_delivery) on conflict do nothing;
  return found;
end;
$$;

-- 7. L'admin relie un produit Okours à son produit Chariow (prd_… ou slug).
create or replace function public.admin_set_chariow_product(target uuid, chariow_id text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Réservé aux administrateurs'; end if;
  update public.products set chariow_product_id = nullif(trim(chariow_id), '') where id = target;
end;
$$;

grant execute on function public.payment_start(text, uuid, uuid, text, public.account_role, uuid, text, text, numeric, text) to anon, authenticated;
grant execute on function public.payment_lookup(text, uuid) to anon, authenticated;
grant execute on function public.payment_confirm(text, text, text, numeric, text) to anon, authenticated;
grant execute on function public.pulse_seen(text, text) to anon, authenticated;
grant execute on function public.admin_set_chariow_product(uuid, text) to authenticated;

-- L'empreinte du jeton est enregistrée à part (jamais dans ce fichier public) :
-- insert into public.private_settings (key, value) values ('payment_token_sha256', '<sha256 hex du jeton>')
--   on conflict (key) do update set value = excluded.value;
