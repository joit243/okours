"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { getSupabase } from "./supabase";
import { useSessionUser, type SessionUser } from "./session";

/*
 * Ce que voit chaque personne :
 *  - visiteur    : pas connecté, ou connecté sans abonnement. Cours, boutique, tarifs, inscription.
 *  - createur    : abonnement Créateur, Créateur Pro ou Membre. En plus : réseau, communautés, son tableau de bord.
 *  - moderateur  : en plus, l'activité de la plateforme (inscriptions, produits, ventes, abonnements).
 *  - admin       : contrôle total (rôles, modérateurs, candidatures, suppression).
 * L'admin peut « voir en tant que » un autre rôle pour comparer les interfaces.
 * La base de données vérifie les droits de son côté : masquer un bouton n'est pas la seule protection.
 */
export type View = "visiteur" | "createur" | "moderateur" | "admin";
export const VIEWS: View[] = ["visiteur", "createur", "moderateur", "admin"];
export const viewLabel: Record<View, string> = { visiteur: "Visiteur", createur: "Créateur", moderateur: "Modérateur", admin: "Admin" };
const RANK: Record<View, number> = { visiteur: 0, createur: 1, moderateur: 2, admin: 3 };

export type Profile = { full_name: string; role: string; is_admin: boolean; is_moderator: boolean; is_trainer?: boolean; is_collaborator?: boolean; is_partner?: boolean; avatar_url?: string | null; bio?: string | null; city?: string | null; country_code?: string | null; subscription_ends_at?: string | null; is_suspended?: boolean };
type Ctx = {
  user: SessionUser;
  profile: Profile | null;
  loading: boolean;
  /** Rôle réel du compte. */
  actual: View;
  /** Rôle affiché (l'admin peut le changer pour prévisualiser). */
  view: View;
  setPreview: (v: View | null) => void;
  /** Relit le profil (après une modification). */
  refresh: () => void;
};

const RoleContext = createContext<Ctx>({ user: null, profile: null, loading: true, actual: "visiteur", view: "visiteur", setPreview: () => {}, refresh: () => {} });
const PREVIEW_KEY = "okours-preview-view";

/** Abonnement en cours : formule payante, date de fin dans le futur, compte non suspendu. */
export function isSubscriptionActive(p: Profile | null) {
  return Boolean(p && p.role !== "visiteur" && !p.is_suspended && p.subscription_ends_at && new Date(p.subscription_ends_at) > new Date());
}

function actualView(p: Profile | null): View {
  if (!p || p.is_suspended) return "visiteur";
  if (p.is_admin) return "admin";
  if (p.is_moderator) return "moderateur";
  return isSubscriptionActive(p) ? "createur" : "visiteur";
}

export function RoleProvider({ children }: { children: ReactNode }) {
  const { user, loading } = useSessionUser();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [checking, setChecking] = useState(true);
  const [preview, setPreviewState] = useState<View | null>(null);
  const [tick, setTick] = useState(0);
  const lastUser = useRef<string | null>(null);

  useEffect(() => {
    const saved = typeof window !== "undefined" ? window.localStorage.getItem(PREVIEW_KEY) : null;
    if (saved && (VIEWS as string[]).includes(saved)) setPreviewState(saved as View);
  }, []);

  useEffect(() => {
    if (loading) return;
    const supabase = getSupabase();
    if (!supabase || !user) {
      setProfile(null);
      setChecking(false);
      return;
    }
    // Masque le contenu seulement quand le compte change, pas lors d'un simple rafraîchissement.
    if (lastUser.current !== user.id) setChecking(true);
    lastUser.current = user.id;
    // select("*") : reste compatible si une colonne récente n'existe pas encore.
    supabase.from("profiles").select("*").eq("id", user.id).single().then(({ data }) => {
      setProfile((data as Profile) ?? null);
      setChecking(false);
    });
  }, [user, loading, tick]);

  const actual = actualView(profile);
  // Seul un admin peut prévisualiser un autre rôle.
  const view = actual === "admin" && preview ? preview : actual;

  function setPreview(v: View | null) {
    setPreviewState(v);
    if (v) window.localStorage.setItem(PREVIEW_KEY, v);
    else window.localStorage.removeItem(PREVIEW_KEY);
  }

  return (
    <RoleContext.Provider value={{ user, profile, loading: loading || checking, actual, view, setPreview, refresh: () => setTick((t) => t + 1) }}>
      {children}
    </RoleContext.Provider>
  );
}

export function useRole() {
  return useContext(RoleContext);
}

/** Vrai si le rôle affiché est au moins `min`. */
export function useCan(min: View) {
  const { view, loading } = useRole();
  return !loading && RANK[view] >= RANK[min];
}

/** Affiche le contenu seulement pour le rôle `min` ou plus ; sinon `fallback`. */
export function RoleGate({ min, children, fallback = null }: { min: View; children: ReactNode; fallback?: ReactNode }) {
  const { loading } = useRole();
  const ok = useCan(min);
  if (loading) return null;
  return <>{ok ? children : fallback}</>;
}
