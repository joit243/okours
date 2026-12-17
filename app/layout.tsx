import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Nav } from "@/components/Nav";
import "./globals.css";

export const metadata: Metadata = {
  title: "Okours academy",
  description: "Apprends. Applique. Gagne. Cours, boutique, réseau et communautés dans une seule plateforme.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <body>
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
      </body>
    </html>
  );
}
