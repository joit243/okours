import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Nav } from "@/components/Nav";
import { RoleProvider } from "@/lib/roles";
import "./globals.css";

export const metadata: Metadata = {
  title: "Okours academy",
  description: "Apprends. Applique. Gagne. Cours, boutique, réseau et communautés dans une seule plateforme.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700;12..96,800&family=Figtree:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <RoleProvider>
        <div className="app">
          <aside className="side">
            <div className="brand">
              <span className="brand-mark" aria-hidden="true">ok.</span>
              Okours
            </div>
            <Nav />
          </aside>
          <main>{children}</main>
        </div>
        </RoleProvider>
      </body>
    </html>
  );
}
