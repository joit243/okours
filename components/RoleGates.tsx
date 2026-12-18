"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { loginThen } from "@/lib/links";
import type { ReactNode } from "react";
import { RoleGate, useRole } from "@/lib/roles";

/** Réservé aux abonnés (Créateur, Créateur Pro, Membre) et à l'équipe. Les visiteurs voient une invitation. */
export function SubscribersOnly({ children, what }: { children: ReactNode; what: string }) {
  const { user } = useRole();
  const path = usePathname();
  return (
    <RoleGate
      min="createur"
      fallback={
        <section className="panel" style={{ maxWidth: 560 }}>
          <h2>{what} est réservé aux abonnés</h2>
          <p className="muted" style={{ margin: "10px 0 16px" }}>
            {user ? "Choisissez un abonnement pour y accéder." : "Créez un compte puis choisissez un abonnement pour y accéder."}
          </p>
          <div className="row" style={{ flexWrap: "wrap" }}>
            {user ? (
              <Link className="btn primary" href="/abonnement">Choisir un abonnement</Link>
            ) : (
              <>
                <Link className="btn primary" href={loginThen(path, true)}>Créer mon compte</Link>
                <Link className="btn" href={loginThen(path)}>J'ai déjà un compte</Link>
              </>
            )}
            <Link className="btn" href="/tarifs">Comparer les formules</Link>
          </div>
        </section>
      }
    >
      {children}
    </RoleGate>
  );
}

/** Contenu visible uniquement par l'équipe (modérateurs et admins). */
export function StaffOnly({ children }: { children: ReactNode }) {
  return <RoleGate min="moderateur">{children}</RoleGate>;
}

/** Contenu masqué pour l'équipe (ex. le formulaire de candidature). */
export function HiddenForStaff({ children }: { children: ReactNode }) {
  const { view, loading } = useRole();
  if (loading) return null;
  return view === "moderateur" || view === "admin" ? null : <>{children}</>;
}
