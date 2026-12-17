"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/", label: "Accueil" },
  { href: "/cours", label: "Cours" },
  { href: "/boutique", label: "Boutique" },
  { href: "/reseau", label: "Réseau" },
  { href: "/communautes", label: "Communautés" },
  { href: "/tarifs", label: "Tarifs" },
  { href: "/espace-createur", label: "Espace créateur" },
  { href: "/devenir-formateur", label: "Devenir formateur" },
  { href: "/connexion", label: "Connexion" },
];

export function Nav() {
  const path = usePathname();
  return (
    <nav className="nav" aria-label="Navigation principale">
      {items.map((i) => (
        <Link key={i.href} href={i.href} aria-current={path === i.href ? "page" : undefined}>
          {i.label}
        </Link>
      ))}
    </nav>
  );
}
