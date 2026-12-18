-- 008 : vitrines de boutique (présentation, logo, couleur, moyens de paiement, contact)
-- et boutiques fermées visibles seulement par leur propriétaire et l'équipe.

alter table public.stores add column if not exists tagline text check (tagline is null or length(tagline) <= 120);
alter table public.stores add column if not exists logo_url text;
alter table public.stores add column if not exists accent text not null default '#1f6bff' check (accent ~ '^#[0-9a-fA-F]{6}$');
alter table public.stores add column if not exists payment_methods text[] not null default array['mobile_money', 'carte'];
alter table public.stores add column if not exists whatsapp text check (whatsapp is null or whatsapp ~ '^[0-9]{6,15}$');
alter table public.stores add column if not exists status text not null default 'ouverte' check (status in ('ouverte', 'fermee'));

drop policy if exists "boutique visible par tous" on public.stores;
create policy "boutique ouverte visible par tous" on public.stores for select
  using (status = 'ouverte' or auth.uid() = owner_id or public.is_staff());

-- Le propriétaire ne peut pas rouvrir une boutique fermée par l'admin.
create or replace function public.keep_store_status_for_admin()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status and not public.is_admin() then
    new.status := old.status;
  end if;
  return new;
end;
$$;
drop trigger if exists stores_status on public.stores;
create trigger stores_status before update on public.stores
  for each row execute function public.keep_store_status_for_admin();
