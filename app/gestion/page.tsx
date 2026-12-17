"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useCan, useRole } from "@/lib/roles";
import {
  AdminApplications, AdminCommunities, AdminPayments, AdminProducts, AdminStats, AdminStores,
  AdminSubscriptions, AdminUsers, StaffActivity,
} from "@/components/AdminTools";

const TABS = [
  { id: "apercu", label: "Vue d'ensemble", text: "Chiffres clés et activité récente de la plateforme." },
  { id: "createurs", label: "Créateurs", text: "Tous les abonnés : formule, date de fin, +30 jours, arrêter, révoquer l'accès, supprimer." },
  { id: "formateurs", label: "Formateurs", text: "Candidatures à valider, et formateurs actifs à retirer ou ajouter." },
  { id: "abonnements", label: "Abonnements et paiements", text: "Demandes à activer et paiements Chariow." },
  { id: "boutiques", label: "Boutiques", text: "Toutes les boutiques, même fermées : voir, fermer, rouvrir, supprimer." },
  { id: "contenus", label: "Produits et cours", text: "Publier, modifier, relier à Chariow, supprimer." },
  { id: "communautes", label: "Communautés", text: "Renommer ou supprimer les serveurs." },
  { id: "equipe", label: "Équipe et comptes", text: "Tout le monde : admins, modérateurs, collaborateurs, partenaires." },
] as const;
type Tab = (typeof TABS)[number]["id"];

/** Espace de gestion de la plateforme : réservé à l'équipe (tout est modifiable par l'admin). */
export default function Gestion() {
  const { loading } = useRole();
  const isStaff = useCan("moderateur");
  const isAdmin = useCan("admin");
  const [tab, setTab] = useState<Tab>("apercu");

  useEffect(() => {
    const read = () => {
      const h = window.location.hash.slice(1) as Tab;
      if (TABS.some((t) => t.id === h)) setTab(h);
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  const go = (id: Tab) => { setTab(id); history.replaceState(null, "", `#${id}`); };

  if (loading) return <p className="muted">Chargement…</p>;
  if (!isStaff) {
    return (
      <section className="pay-status">
        <span className="pg-kicker">Gestion</span>
        <h1>Espace réservé à l'équipe Okours</h1>
        <p>Cette page sert aux administrateurs et aux modérateurs.</p>
        <Link className="btn primary" href="/">Retour à l'accueil</Link>
      </section>
    );
  }
  const current = TABS.find((t) => t.id === tab)!;

  return (
    <>
      <header className="pg-hero">
        <span className="pg-kicker">{isAdmin ? "Administration" : "Modération"}</span>
        <h1>Gestion de la plateforme</h1>
        <p className="pg-lead">Tout ce que vous contrôlez sur Okours, au même endroit.</p>
      </header>

      <nav className="gs-tabs" aria-label="Rubriques de gestion">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? "gs-tab on" : "gs-tab"} aria-current={tab === t.id ? "page" : undefined} onClick={() => go(t.id)}>{t.label}</button>
        ))}
      </nav>
      <p className="muted gs-hint">{current.text}</p>

      {tab === "apercu" && <><AdminStats /><StaffActivity /></>}
      {tab === "createurs" && <AdminUsers key="c" preset="abonnes" title="Créateurs abonnés" />}
      {tab === "formateurs" && <><AdminApplications /><AdminUsers key="f" preset="formateur" title="Formateurs actifs" /></>}
      {tab === "abonnements" && <><AdminSubscriptions /><AdminPayments /></>}
      {tab === "boutiques" && (isAdmin ? <AdminStores /> : <div className="empty">La gestion des boutiques est réservée aux administrateurs.</div>)}
      {tab === "contenus" && <><AdminProducts scope="produits" /><AdminProducts scope="cours" /></>}
      {tab === "communautes" && <AdminCommunities />}
      {tab === "equipe" && <AdminUsers key="e" preset="tous" title="Tous les comptes et l'équipe" />}
    </>
  );
}
