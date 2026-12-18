-- 009 : les visiteurs non connectés doivent pouvoir lire produits et boutiques publiés.
-- Les politiques appellent is_staff()/is_admin(), qui renvoient simplement false pour eux.
grant execute on function public.is_staff() to anon;
grant execute on function public.is_admin() to anon;
