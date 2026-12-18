"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRole, VIEWS, viewLabel, type View } from "@/lib/roles";

const RANK: Record<View, number> = { visiteur: 0, createur: 1, moderateur: 2, admin: 3 };

// `min` : rôle minimum pour voir le lien. `max` : le lien disparaît au-delà (ex. « Devenir créateur »).
const items: { href: string; label: string; min?: View; max?: View; auth?: boolean }[] = [
  { href: "/", label: "Accueil" },
  { href: "/gestion", label: "Gestion", min: "moderateur" },
  { href: "/cours", label: "Cours" },
  { href: "/mes-cours", label: "Mes cours", auth: true },
  { href: "/boutique", label: "Boutique" },
  { href: "/tarifs", label: "Abonnements", max: "createur" },
  { href: "/reseau", label: "Réseau", min: "createur" },
  { href: "/communautes", label: "Communautés", min: "createur" },
  { href: "/ma-boutique", label: "Ma boutique", min: "createur" },
  { href: "/espace-createur", label: "Tableau de bord", min: "createur" },
  { href: "/devenir-formateur", label: "Devenir formateur" },
];

export function Nav() {
  const path = usePathname();
  const { user, profile, view, actual, loading, setPreview } = useRole();
  const visible = items.filter((i) => (!i.auth || user) && RANK[view] >= RANK[i.min ?? "visiteur"] && RANK[view] <= RANK[i.max ?? "admin"]);
  // L'équipe voit les candidatures sur la page formateur : on renomme le lien pour elle.
  const label = (i: (typeof items)[number]) => (i.href === "/devenir-formateur" && RANK[view] >= RANK.moderateur ? "Candidatures formateur" : i.label);

  return (
    <>
      <nav className="nav" aria-label="Navigation principale">
        {visible.map((i) => (
          <Link key={i.href} href={i.href} aria-current={path === i.href ? "page" : undefined} className={i.href === "/gestion" ? "nav-admin" : undefined}>
            {label(i)}
          </Link>
        ))}
        {user ? (
          <Link href="/compte" aria-current={path === "/compte" ? "page" : undefined}>Mon compte</Link>
        ) : (
          <Link href="/connexion" aria-current={path === "/connexion" ? "page" : undefined}>Connexion / Inscription</Link>
        )}
      </nav>

      {!loading && (
        <div className="role-box">
          <span className="muted">{user ? "Connecté en tant que" : "Vous naviguez en"}</span>
          <span className={`role-pill role-${view}`}>{viewLabel[view]}</span>
          {profile?.is_suspended && <span className="role-warn">Compte suspendu par l'administrateur</span>}
          {!profile?.is_suspended && profile && profile.role !== "visiteur" && actual === "visiteur" && (
            <Link href={`/abonnement?plan=${profile.role}`} className="role-warn">Abonnement expiré · Renouveler</Link>
          )}
          {actual === "admin" && (
            <label className="role-switch">
              <span className="muted">Voir en tant que</span>
              <select className="field" value={view} onChange={(e) => setPreview(e.target.value === "admin" ? null : (e.target.value as View))}>
                {VIEWS.map((v) => <option key={v} value={v}>{viewLabel[v]}</option>)}
              </select>
            </label>
          )}
          {actual === "admin" && view !== "admin" && (
            <button className="btn" onClick={() => setPreview(null)}>Revenir en admin</button>
          )}
        </div>
      )}
    </>
  );
}
