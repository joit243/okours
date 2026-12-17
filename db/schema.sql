-- Schéma initial Okours. À appliquer dans Supabase (SQL Editor) une fois le projet créé.
-- Les tables reposent sur auth.users de Supabase. La sécurité ligne par ligne (RLS) est activée en bas.

create extension if not exists "pgcrypto";

create type public.account_role as enum ('visiteur', 'createur', 'createur_pro', 'membre');
create type public.trainer_status as enum ('en_attente', 'approuve', 'refuse');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  country_code char(2),                  -- pour la devise affichée
  role public.account_role not null default 'visiteur',
  is_trainer boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.trainer_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  expertise text not null,
  bio text,
  status public.trainer_status not null default 'en_attente',
  created_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  kind text not null check (kind in ('digital', 'ebook', 'service', 'course')),
  price_minor integer not null check (price_minor >= 0),  -- montant en unité la plus petite
  currency char(3) not null,
  chariow_product_id text,                -- lien vers le produit Chariow
  published boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid not null references public.profiles (id),
  product_id uuid not null references public.products (id),
  amount_minor integer not null,
  commission_minor integer not null,      -- 2 % de amount_minor
  status text not null default 'en_attente',
  chariow_order_id text,
  created_at timestamptz not null default now()
);

create table public.communities (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  description text,
  created_at timestamptz not null default now()
);

create table public.channels (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities (id) on delete cascade,
  name text not null,
  unique (community_id, name)
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid not null references public.channels (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);

create table public.memberships (
  community_id uuid not null references public.communities (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  primary key (community_id, user_id)
);

-- Sécurité ligne par ligne
alter table public.profiles enable row level security;
alter table public.trainer_applications enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.communities enable row level security;
alter table public.channels enable row level security;
alter table public.messages enable row level security;
alter table public.memberships enable row level security;

create policy "profil visible par tous" on public.profiles for select using (true);
create policy "profil modifiable par son propriétaire" on public.profiles for update using (auth.uid() = id);

create policy "candidature visible par son auteur" on public.trainer_applications for select using (auth.uid() = user_id);
create policy "candidature créée par son auteur" on public.trainer_applications for insert with check (auth.uid() = user_id);

create policy "produit publié visible par tous" on public.products for select using (published or auth.uid() = owner_id);
create policy "produit géré par son créateur" on public.products for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

create policy "commande visible par l'acheteur" on public.orders for select using (auth.uid() = buyer_id);

create policy "communauté visible par tous" on public.communities for select using (true);
create policy "communauté créée par son propriétaire" on public.communities for insert with check (auth.uid() = owner_id);
create policy "communauté gérée par son propriétaire" on public.communities for update using (auth.uid() = owner_id);

create policy "salon visible par tous" on public.channels for select using (true);
create policy "salon géré par le propriétaire" on public.channels for all
  using (exists (select 1 from public.communities c where c.id = community_id and c.owner_id = auth.uid()))
  with check (exists (select 1 from public.communities c where c.id = community_id and c.owner_id = auth.uid()));

create policy "message lisible par les membres" on public.messages for select
  using (exists (select 1 from public.channels ch join public.memberships m on m.community_id = ch.community_id
                 where ch.id = channel_id and m.user_id = auth.uid()));
create policy "message écrit par un membre" on public.messages for insert
  with check (auth.uid() = author_id and exists (select 1 from public.channels ch join public.memberships m on m.community_id = ch.community_id
                 where ch.id = channel_id and m.user_id = auth.uid()));

create policy "adhésion visible par tous" on public.memberships for select using (true);
create policy "adhésion gérée par son utilisateur" on public.memberships for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
