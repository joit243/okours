"use client";

import Link from "next/link";
import { CreatorDashboard } from "@/components/CreatorDashboard";

/** Tableau de bord : raccourcis vers la boutique et l'ajout d'offres, puis ventes et produits. */
export function CreatorWorkspace() {
  return (
    <>
      <div className="cw-actions">
        <Link href="/ma-boutique" className="cw-card cw-main">
          <span className="cw-ico" aria-hidden="true">🏪</span>
          <b>Voir ma boutique</b>
          <span>Votre vitrine telle que vos clients la voient, avec vos produits, services et formations.</span>
        </Link>
        <Link href="/espace-createur/nouveau" className="cw-card">
          <span className="cw-ico" aria-hidden="true">＋</span>
          <b>Ajouter une offre</b>
          <span>Produit numérique, service ou formation.</span>
        </Link>
        <Link href="/espace-createur/boutique" className="cw-card">
          <span className="cw-ico" aria-hidden="true">✎</span>
          <b>Présentation de la boutique</b>
          <span>Nom, logo, couleur, paiements, WhatsApp.</span>
        </Link>
      </div>
      <CreatorDashboard />
    </>
  );
}
