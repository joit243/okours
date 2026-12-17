"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useRole } from "@/lib/roles";
import { loginThen } from "@/lib/links";

/**
 * Bouton d'achat ou d'inscription. Sans compte : mène à la connexion puis revient ici.
 * Avec un compte : confirme la demande. Le paiement Chariow sera branché dès réception de la clé API.
 */
export function BuyButton({ title, free }: { title: string; free: boolean }) {
  const { user } = useRole();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const label = free ? "S'inscrire" : "Acheter";
  if (!user) return <Link href={loginThen(path)} className="btn primary">{label}</Link>;
  return (
    <>
      <button type="button" className={open ? "btn on" : "btn primary"} onClick={() => setOpen(!open)} aria-expanded={open}>{open ? "Fermer" : label}</button>
      {open && (
        <div className="buy-pop" role="dialog" aria-label={`${label} : ${title}`}>
          <b>{free ? "Inscriptions bientôt ouvertes" : "Paiement bientôt disponible"}</b>
          <p>{free
            ? `L'accès à « ${title} » s'ouvrira depuis votre compte dès l'ouverture des inscriptions.`
            : `Le paiement de « ${title} » par Mobile Money ou carte (Chariow) sera activé très bientôt.`}</p>
        </div>
      )}
    </>
  );
}
