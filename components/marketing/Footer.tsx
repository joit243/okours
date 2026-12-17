import Link from "next/link";

/** Pied de page complet : marque, mission, liens. */
export function Footer() {
  return (
    <footer className="ok-footer">
      <div className="ok-footer-grid">
        <div>
          <div className="brand" style={{ padding: 0 }}><span className="brand-mark" aria-hidden="true">ok.</span>Okours academy</div>
          <p className="muted" style={{ marginTop: 12, maxWidth: 38 + "ch" }}>
            L'académie et la plateforme des créateurs, formateurs et entrepreneurs. Apprends. Applique. Gagne.
          </p>
        </div>
        <nav aria-label="Apprendre">
          <h4>Apprendre</h4>
          <Link href="/cours">Tous les cours</Link>
          <Link href="/boutique">Boutique</Link>
          <Link href="/communautes">Communautés</Link>
        </nav>
        <nav aria-label="Enseigner et vendre">
          <h4>Enseigner et vendre</h4>
          <Link href="/tarifs">Abonnements</Link>
          <Link href="/espace-createur">Tableau de bord</Link>
          <Link href="/devenir-formateur">Devenir formateur</Link>
        </nav>
        <nav aria-label="Compte">
          <h4>Compte</h4>
          <Link href="/connexion">Connexion</Link>
          <Link href="/connexion?mode=inscription">Créer un compte</Link>
          <Link href="/reseau">Réseau</Link>
        </nav>
      </div>
      <p className="muted ok-footer-copy">© {new Date().getFullYear()} Okours academy. Tous droits réservés.</p>
    </footer>
  );
}
