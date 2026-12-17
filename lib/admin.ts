"use client";

import { useRole } from "./roles";

/** Indique si le rôle affiché est admin (tient compte de l'aperçu « voir en tant que »). */
export function useIsAdmin() {
  const { view, loading, user } = useRole();
  return { isAdmin: !loading && view === "admin", loading, user };
}
