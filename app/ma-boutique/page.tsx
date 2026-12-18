"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { useRole } from "@/lib/roles";
import { loginThen } from "@/lib/links";

/** « Ma boutique » : ouvre la vitrine du créateur ; s'il n'a pas encore de boutique, l'invite à la créer. */
export default function MaBoutique() {
  const { user, loading } = useRole();
  const router = useRouter();
  const [none, setNone] = useState(false);

  useEffect(() => {
    if (loading || !user) return;
    getSupabase()?.from("stores").select("slug").eq("owner_id", user.id).maybeSingle().then(({ data }) => {
      if (data?.slug) router.replace(`/boutique/${data.slug}`); else setNone(true);
    });
  }, [user, loading, router]);

  if (!loading && !user) {
    return <section className="pay-status"><h1>Ma boutique</h1><p>Connectez-vous pour ouvrir votre boutique.</p><Link className="btn primary" href={loginThen("/ma-boutique")}>Se connecter</Link></section>;
  }
  if (!none) return <p className="muted">Ouverture de votre boutique…</p>;
  return (
    <section className="pay-status">
      <span className="pg-kicker">Ma boutique</span>
      <h1>Vous n'avez pas encore de boutique</h1>
      <p>Créez-la en deux minutes : nom, logo, couleur et moyens de paiement. Vous pourrez ensuite y ajouter vos produits, services et formations.</p>
      <Link className="btn primary" href="/espace-createur/boutique">Créer ma boutique</Link>
    </section>
  );
}
