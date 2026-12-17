"use client";

import { useState } from "react";
import { CreatorDashboard } from "@/components/CreatorDashboard";
import { ProductForm } from "@/components/ProductForm";
import { StoreForm } from "./StoreForm";
import { CourseForm } from "./CourseForm";

/** Tableau de bord + formulaires ; la liste se recharge après chaque création. */
export function CreatorWorkspace() {
  const [version, setVersion] = useState(0);
  const bump = () => setVersion((v) => v + 1);
  return (
    <>
      <nav className="cr-jump" aria-label="Aller à">
        <a href="#ventes">Mes ventes</a>
        <a href="#boutique">Modifier ma boutique</a>
        <a href="#produit">Ajouter un produit</a>
        <a href="#cours">Ajouter un cours</a>
      </nav>
      <div id="ventes"><CreatorDashboard version={version} /></div>
      <div className="cr-grid">
        <section id="boutique"><StoreForm /></section>
        <section id="produit"><ProductForm onCreated={bump} /></section>
      </div>
      <section id="cours" style={{ marginTop: 16 }}><CourseForm onCreated={bump} /></section>
    </>
  );
}
