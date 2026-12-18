"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useRole } from "@/lib/roles";
import { loginThen } from "@/lib/links";
import { PayForm } from "@/components/PayForm";

/**
 * Bouton d'achat ou d'inscription. Sans compte : mène à la connexion puis revient ici.
 * Avec un compte : ouvre le paiement Chariow (Mobile Money ou carte).
 */
export function BuyButton({ id, title, free }: { id: string; title: string; free: boolean }) {
  const { user } = useRole();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [unavailable, setUnavailable] = useState<string | null>(null);
  const label = free ? "S'inscrire" : "Acheter";
  const real = /^[0-9a-f-]{36}$/i.test(id);
  if (!user) return <Link href={loginThen(real ? `/produit/${id}` : path)} className="btn primary">{label}</Link>;
  // Gratuit : pas de paiement, l'accès est ouvert à tout membre connecté.
  if (free && real) return <Link href={`/produit/${id}`} className="btn primary">{label}</Link>;
  return (
    <>
      <button type="button" className={open ? "btn on" : "btn primary"} onClick={() => { setOpen(!open); setUnavailable(null); }} aria-expanded={open}>{open ? "Fermer" : label}</button>
      {open && (
        <div className="buy-pop" role="dialog" aria-label={`${label} : ${title}`}>
          <b>{title}</b>
          {unavailable
            ? <p>{unavailable} L'équipe Okours le rend disponible très bientôt.</p>
            : <PayForm target={{ kind: "produit", productId: id }} label={free ? "Obtenir l'accès" : "Payer avec Chariow"} onUnavailable={setUnavailable} />}
        </div>
      )}
    </>
  );
}
