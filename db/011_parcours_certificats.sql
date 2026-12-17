-- 011 : progression des apprenants leçon par leçon, et certificats de fin de cours.

create table if not exists public.lesson_progress (
  user_id uuid not null references public.profiles (id) on delete cascade,
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  completed_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);
alter table public.lesson_progress enable row level security;
create policy "progression lue par l'apprenant ou l'équipe" on public.lesson_progress for select
  using (auth.uid() = user_id or public.is_staff());
create policy "progression notée par l'apprenant" on public.lesson_progress for insert
  with check (auth.uid() = user_id and exists (select 1 from public.lessons l where l.id = lesson_id and public.has_product_access(l.product_id)));
create policy "progression retirée par l'apprenant" on public.lesson_progress for delete using (auth.uid() = user_id);

-- Certificat : délivré seulement si toutes les leçons du cours sont terminées.
create table if not exists public.certificates (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  user_id uuid not null references public.profiles (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  learner_name text not null,
  course_title text not null,
  trainer_name text,
  issued_at timestamptz not null default now(),
  unique (user_id, product_id)
);
alter table public.certificates enable row level security;
create policy "certificat lu par son titulaire ou l'équipe" on public.certificates for select
  using (auth.uid() = user_id or public.is_staff());

create or replace function public.issue_certificate(p uuid)
returns text language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  total int; done int; existing text; c text; pr public.products; who text; trainer text;
begin
  if me is null then raise exception 'Connectez-vous'; end if;
  select * into pr from public.products where id = p;
  if pr.id is null or pr.kind <> 'course' then raise exception 'Cours introuvable'; end if;
  if not public.has_product_access(p) then raise exception 'Vous n''êtes pas inscrit à ce cours'; end if;
  select code into existing from public.certificates where user_id = me and product_id = p;
  if existing is not null then return existing; end if;
  select count(*) into total from public.lessons where product_id = p;
  select count(*) into done from public.lesson_progress lp join public.lessons l on l.id = lp.lesson_id
    where lp.user_id = me and l.product_id = p;
  if total = 0 or done < total then raise exception 'Terminez toutes les leçons pour obtenir le certificat (% / %)', done, total; end if;
  select full_name into who from public.profiles where id = me;
  select full_name into trainer from public.profiles where id = pr.owner_id;
  c := 'OK-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  insert into public.certificates (code, user_id, product_id, learner_name, course_title, trainer_name)
    values (c, me, p, coalesce(nullif(trim(who), ''), 'Apprenant Okours'), pr.title, trainer);
  return c;
end;
$$;
grant execute on function public.issue_certificate(uuid) to authenticated;

-- Vérification publique d'un certificat par son code.
create or replace function public.verify_certificate(c text)
returns table (code text, learner_name text, course_title text, trainer_name text, issued_at timestamptz)
language sql stable security definer set search_path = public as $$
  select code, learner_name, course_title, trainer_name, issued_at from public.certificates where code = upper(trim(c));
$$;
grant execute on function public.verify_certificate(text) to anon, authenticated;
