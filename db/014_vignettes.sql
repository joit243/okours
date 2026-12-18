-- 014 : vignette (image de couverture) des produits et cours, hébergée dans le bucket public « avatars ».
alter table public.products add column if not exists cover_url text;
alter table public.products drop constraint if exists products_cover_url_https;
alter table public.products add constraint products_cover_url_https check (cover_url is null or (cover_url ~ '^https://\S+$' and length(cover_url) <= 1000));
